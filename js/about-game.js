(() => {
  const intro = document.querySelector("[data-game-intro]");
  const gameShell = document.querySelector("[data-game-shell]");
  const canvas = document.querySelector(".journey-canvas");

  if (!intro || !gameShell || !canvas) return;

  const context = canvas.getContext("2d");
  const startButton = document.querySelector("[data-start-game]");
  const startLabel = document.querySelector("[data-start-label]");
  const overlay = document.querySelector("[data-game-overlay]");
  const levelLabel = document.querySelector("[data-level-label]");
  const progress = document.querySelector("[data-progress]");
  const progressFill = document.querySelector("[data-progress-fill]");
  const progressLabel = document.querySelector("[data-progress-label]");
  const pauseButton = document.querySelector("[data-pause-game]");
  const restartButton = document.querySelector("[data-restart-level]");
  const toast = document.querySelector("[data-game-toast]");
  const announcer = document.querySelector("[data-game-announcer]");
  const levelCards = Array.from(document.querySelectorAll("[data-level-card]"));
  const aboutSections = Array.from(document.querySelectorAll("[data-about-section]"));
  const continueButtons = Array.from(document.querySelectorAll("[data-continue-level]"));
  const finalMessage = document.querySelector("[data-final-message]");
  const replayButton = document.querySelector("[data-replay-game]");

  if (!context || !startButton || !overlay || !levelLabel || !progress || !progressFill || !progressLabel || !pauseButton || !restartButton || !announcer) {
    if (startButton) startButton.disabled = true;
    if (announcer) announcer.textContent = "The game could not start because required game elements or canvas support are unavailable.";
    return;
  }

  const levels = [
    {
      name: "My Path in Education",
      intro: "Jump over a few classroom-inspired obstacles and reach the graduation beacon.",
      length: 2.15,
      style: "library",
      colors: {
        sky: "#101a35",
        horizon: "#243454",
        ground: "#111b31",
        accent: "#f4c76b",
        secondary: "#88b8e8",
        danger: "#ff967d",
        platform: "#c5e0ff"
      },
      checkpoints: [0.48, 0.68],
      obstacles: [
        { at: 0.2, type: "book" },
        { at: 0.39, type: "pencil" },
        { at: 0.59, type: "book" },
        { at: 0.8, type: "cap" }
      ]
    },
    {
      name: "My Interests",
      intro: "Explore a brighter world of ideas. Keep moving and hop over the creative markers along the way.",
      length: 2.3,
      style: "explore",
      colors: {
        sky: "#082c35",
        horizon: "#174b50",
        ground: "#0b272d",
        accent: "#72e0c3",
        secondary: "#c0a3ff",
        danger: "#ffbd69",
        platform: "#a9f3da"
      },
      checkpoints: [0.4, 0.5, 0.7],
      obstacles: [
        { at: 0.19, type: "orbit" },
        { at: 0.39, type: "node" },
        { at: 0.6, type: "tablet" },
        { at: 0.81, type: "leaf" }
      ]
    },
    {
      name: "Math & Sports",
      intro: "The final stretch mixes quick sums and sports shapes. A few more easy jumps will bring you to the finish.",
      length: 2.45,
      style: "arena",
      colors: {
        sky: "#1c1438",
        horizon: "#342653",
        ground: "#19152f",
        accent: "#c4a4ff",
        secondary: "#ffcf74",
        danger: "#ff7d9a",
        platform: "#f5d894"
      },
      checkpoints: [0.25, 0.42, 0.6, 0.76],
      obstacles: [
        { at: 0.16, type: "equation" },
        { at: 0.32, type: "ball" },
        { at: 0.49, type: "shape" },
        { at: 0.67, type: "equation" },
        { at: 0.84, type: "ball" }
      ]
    }
  ];

  const levelStorageKey = "nihad-about-journey-unlocked";
  const blockedKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", " ", "Spacebar"]);
  const heldKeys = new Set();
  const abortController = new AbortController();
  const player = { x: 40, y: 0, width: 30, height: 40, velocityY: 0, grounded: true };
  let state = "intro";
  let levelIndex = 0;
  let unlockedCount = 0;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let worldWidth = 0;
  let groundY = 0;
  let cameraX = 0;
  let checkpointX = 40;
  let checkpointIndex = 0;
  let jumpQueued = false;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let hitUntil = 0;
  let toastTimeout = 0;

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function makeButton(text, callback) {
    const button = makeElement("button", "button button-primary", text);
    button.type = "button";
    button.addEventListener("click", callback);
    return button;
  }

  function announce(message) {
    announcer.textContent = message;
  }

  function updateHud(percent) {
    const current = levels[levelIndex];
    levelLabel.textContent = `Level ${levelIndex + 1}/3 · ${current.name}`;
    levelCards.forEach((card, index) => {
      card.classList.toggle("is-current", index === levelIndex);
      card.classList.toggle("is-unlocked", index < unlockedCount);
    });

    const amount = Math.max(0, Math.min(100, Math.round(percent)));
    progress.setAttribute("aria-valuenow", String(amount));
    progressFill.style.width = `${amount}%`;
    progressLabel.textContent = `${amount}%`;
  }

  function createPanel(kicker, title, copy) {
    const panel = makeElement("section", "journey-dialog");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    const headingId = `journey-dialog-title-${Date.now()}`;
    panel.setAttribute("aria-labelledby", headingId);
    panel.append(makeElement("p", "eyebrow", kicker));
    const heading = makeElement("h2", "", title);
    heading.id = headingId;
    panel.append(heading);
    if (copy) panel.append(makeElement("p", "journey-dialog-copy", copy));
    return panel;
  }

  function showOverlay(panel) {
    overlay.replaceChildren(panel);
    overlay.hidden = false;
    const firstButton = panel.querySelector("button");
    if (firstButton) firstButton.focus();
  }

  function hideOverlay() {
    overlay.hidden = true;
    overlay.replaceChildren();
  }

  function clearAnimation() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrameTime = 0;
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const oldWorldWidth = worldWidth;
    const playerFraction = oldWorldWidth ? player.x / oldWorldWidth : 0;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const canvasWidth = Math.round(bounds.width * pixelRatio);
    const canvasHeight = Math.round(bounds.height * pixelRatio);

    if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
    }

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    viewportWidth = bounds.width;
    viewportHeight = bounds.height;
    groundY = viewportHeight - 42;
    worldWidth = viewportWidth * levels[levelIndex].length;
    player.x = oldWorldWidth ? Math.min(playerFraction * worldWidth, worldWidth - player.width) : 40;
    player.y = groundY - player.height;
    checkpointX = checkpointIndex ? worldWidth * levels[levelIndex].checkpoints[checkpointIndex - 1] : 40;
    cameraX = Math.max(0, Math.min(player.x - viewportWidth * 0.28, worldWidth - viewportWidth));
    drawScene(performance.now());
  }

  function showInstructions() {
    const current = levels[levelIndex];
    const panel = createPanel(`Level ${levelIndex + 1} of 3`, current.name, current.intro);
    panel.append(makeElement("p", "journey-controls-hint", "Use ← / → to move and ↑ or Space to jump. Reach the glowing finish marker."));
    panel.append(makeButton("Start Level", beginLevel));
    showOverlay(panel);
  }

  function setupLevel(index) {
    clearAnimation();
    levelIndex = index;
    state = "instructions";
    heldKeys.clear();
    jumpQueued = false;
    player.x = 40;
    player.velocityY = 0;
    player.grounded = true;
    checkpointX = 40;
    checkpointIndex = 0;
    hitUntil = 0;
    intro.hidden = true;
    gameShell.hidden = false;
    resizeCanvas();
    player.x = 40;
    checkpointX = 40;
    cameraX = 0;
    player.y = groundY - player.height;
    updateHud(0);
    pauseButton.textContent = "Pause";
    pauseButton.disabled = true;
    restartButton.disabled = false;
    showInstructions();
    announce(`Level ${levelIndex + 1} of 3: ${levels[levelIndex].name}. Instructions shown.`);
    gameShell.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function beginLevel() {
    state = "playing";
    hideOverlay();
    pauseButton.textContent = "Pause";
    pauseButton.disabled = false;
    lastFrameTime = 0;
    canvas.focus({ preventScroll: true });
    if (!animationFrame) animationFrame = requestAnimationFrame(gameLoop);
  }

  function pauseGame() {
    if (state === "playing") {
      state = "paused";
      heldKeys.clear();
      clearAnimation();
      pauseButton.textContent = "Resume";
      const panel = createPanel("Game Paused", "Take a breather.", "Your level progress is saved. Resume when you are ready.");
      panel.append(makeButton("Resume Game", resumeGame));
      showOverlay(panel);
      announce("Game paused.");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function resumeGame() {
    state = "playing";
    hideOverlay();
    pauseButton.textContent = "Pause";
    lastFrameTime = 0;
    if (!animationFrame) animationFrame = requestAnimationFrame(gameLoop);
    canvas.focus({ preventScroll: true });
    announce("Game resumed.");
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => {
      toast.hidden = true;
    }, 1400);
  }

  function retryFromCheckpoint() {
    state = "playing";
    hideOverlay();
    pauseButton.textContent = "Pause";
    pauseButton.disabled = false;
    lastFrameTime = 0;
    if (!animationFrame) animationFrame = requestAnimationFrame(gameLoop);
    canvas.focus({ preventScroll: true });
    announce(`Retrying Level ${levelIndex + 1} from the last checkpoint.`);
  }

  function handleCollision(timestamp) {
    player.x = checkpointX + 30;
    player.y = groundY - player.height;
    player.velocityY = 0;
    player.grounded = true;
    cameraX = Math.max(0, Math.min(player.x - viewportWidth * 0.28, worldWidth - viewportWidth));
    heldKeys.clear();
    jumpQueued = false;
    hitUntil = timestamp + 550;
    state = "retry";
    clearAnimation();
    const goalX = worldWidth - player.width - 22;
    updateHud((player.x + player.width) / goalX * 100);
    const panel = createPanel("Obstacle hit", "Try that jump again.", "You are back at the nearest checkpoint. Your level progress is still here.");
    panel.append(makeButton("Retry from checkpoint", retryFromCheckpoint));
    showOverlay(panel);
    announce(`Obstacle hit in Level ${levelIndex + 1}. Retry from the last checkpoint.`);
  }

  function unlockSection(index, persist = true, showMessage = false) {
    const section = aboutSections[index];
    if (!section) return;

    section.hidden = false;
    if (showMessage) {
      const message = section.querySelector("[data-unlock-message]");
      if (message) {
        message.textContent = `Level ${index + 1} Completed!`;
        message.hidden = false;
        message.classList.remove("is-revealed");
        void message.offsetWidth;
        message.classList.add("is-revealed");
      }
    }

    unlockedCount = Math.max(unlockedCount, index + 1);
    if (index === 2 && finalMessage) finalMessage.hidden = false;
    levelCards[index].classList.add("is-unlocked");

    if (persist) {
      try {
        window.localStorage.setItem(levelStorageKey, String(unlockedCount));
      } catch {
        return false;
      }
    }
    return true;
  }

  function completeLevel() {
    state = "complete";
    clearAnimation();
    pauseButton.disabled = true;
    updateHud(100);
    const saved = unlockSection(levelIndex, true, true);

    const section = aboutSections[levelIndex];
    const name = levels[levelIndex].name;
    const persistenceNotice = saved ? "" : " Progress could not be saved in this browser.";
    announce(`Level ${levelIndex + 1} completed. ${name} is now unlocked.${persistenceNotice}`);
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startJourney() {
    const nextLevel = unlockedCount < levels.length ? unlockedCount : 0;
    setupLevel(nextLevel);
  }

  function continueToLevel(index) {
    if (index > 2 || !aboutSections[index - 1] || aboutSections[index - 1].hidden) return;
    setupLevel(index);
  }

  function restartLevel() {
    if (state === "playing" || state === "paused" || state === "retry" || state === "complete") {
      setupLevel(levelIndex);
    }
  }

  function replayJourney() {
    setupLevel(0);
  }

  function restoreUnlocks() {
    let savedProgress;
    try {
      savedProgress = window.localStorage.getItem(levelStorageKey);
    } catch {
      announce("Saved journey progress could not be loaded in this browser.");
      return;
    }

    const savedCount = Number(savedProgress);
    if (!savedProgress || !Number.isInteger(savedCount) || savedCount < 1 || savedCount > levels.length) return;

    for (let index = 0; index < savedCount; index += 1) {
      unlockSection(index, false);
    }
    if (startLabel) startLabel.textContent = savedCount === levels.length ? "Play Again" : "Continue Journey";
  }

  function obstacleList() {
    const scale = Math.max(0.82, Math.min(1.05, viewportWidth / 960));
    return levels[levelIndex].obstacles.map((obstacle, index) => {
      const width = (obstacle.width || 48) * scale;
      const height = (obstacle.height || 42 + (index % 2) * 4) * scale;
      return {
        x: worldWidth * obstacle.at,
        y: groundY - height,
        width,
        height,
        type: obstacle.type,
        accent: index % 2 === 0
      };
    });
  }

  function updateGame(delta, timestamp) {
    const movementSpeed = Math.min(280, Math.max(112, viewportWidth * 0.22));
    const direction = Number(heldKeys.has("right")) - Number(heldKeys.has("left"));
    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x + direction * movementSpeed * delta));

    if (jumpQueued && player.grounded) {
      player.velocityY = -600;
      player.grounded = false;
    }
    jumpQueued = false;

    if (!player.grounded) {
      player.velocityY += 1200 * delta;
      player.y += player.velocityY * delta;
      if (player.y + player.height >= groundY) {
        player.y = groundY - player.height;
        player.velocityY = 0;
        player.grounded = true;
      }
    }

    const current = levels[levelIndex];
    if (checkpointIndex < current.checkpoints.length && player.x >= worldWidth * current.checkpoints[checkpointIndex]) {
      checkpointX = worldWidth * current.checkpoints[checkpointIndex];
      checkpointIndex += 1;
      showToast("Checkpoint reached");
      announce("Checkpoint reached.");
    }

    const playerBox = {
      left: player.x + 4,
      right: player.x + player.width - 4,
      top: player.y + 3,
      bottom: player.y + player.height
    };
    const hit = obstacleList().some((obstacle) => (
      playerBox.right > obstacle.x
      && playerBox.left < obstacle.x + obstacle.width
      && playerBox.bottom > obstacle.y
      && playerBox.top < groundY
    ));

    if (hit && timestamp >= hitUntil) {
      handleCollision(timestamp);
      return;
    }

    cameraX = Math.max(0, Math.min(player.x - viewportWidth * 0.28, worldWidth - viewportWidth));
    const goalX = worldWidth - player.width - 22;
    const percent = (player.x + player.width) / goalX * 100;
    updateHud(percent);

    if (player.x >= goalX) {
      drawScene(timestamp);
      completeLevel();
    }
  }

  function drawRoundRect(x, y, width, height, radius) {
    const corner = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + corner, y);
    context.arcTo(x + width, y, x + width, y + height, corner);
    context.arcTo(x + width, y + height, x, y + height, corner);
    context.arcTo(x, y + height, x, y, corner);
    context.arcTo(x, y, x + width, y, corner);
    context.closePath();
  }

  function drawStar(x, y, outer, inner, points = 5) {
    context.beginPath();
    for (let index = 0; index < points * 2; index += 1) {
      const radius = index % 2 === 0 ? outer : inner;
      const angle = -Math.PI / 2 + index * Math.PI / points;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
  }

  function drawBackground(timestamp) {
    const current = levels[levelIndex];
    const colors = current.colors;
    const gradient = context.createLinearGradient(0, 0, 0, viewportHeight);
    gradient.addColorStop(0, colors.sky);
    gradient.addColorStop(1, colors.horizon);
    context.fillStyle = gradient;
    context.fillRect(0, 0, viewportWidth, viewportHeight);

    if (current.style === "library") {
      context.globalAlpha = 0.32;
      for (let index = 0; index < 8; index += 1) {
        const x = ((index * 170 - cameraX * 0.16) % (viewportWidth + 180) + viewportWidth + 180) % (viewportWidth + 180) - 40;
        const height = 50 + (index % 3) * 22;
        context.fillStyle = colors.secondary;
        context.fillRect(x, groundY * 0.42 - height, 120, height);
        context.strokeStyle = colors.accent;
        context.strokeRect(x + 10, groundY * 0.42 - height + 10, 100, height - 20);
      }
      context.globalAlpha = 0.44;
      for (let index = 0; index < 12; index += 1) {
        const x = ((index * 113 - cameraX * 0.28) % (viewportWidth + 130) + viewportWidth + 130) % (viewportWidth + 130) - 30;
        const y = groundY * 0.28 + ((index * 37) % Math.max(60, groundY * 0.34));
        drawStar(x, y, index % 3 === 0 ? 6 : 3.5, 1.8);
        context.fillStyle = colors.accent;
        context.fill();
      }
      context.globalAlpha = 1;
      context.fillStyle = colors.accent;
      context.globalAlpha = 0.7;
      context.font = "700 20px Segoe UI, sans-serif";
      context.fillText("A + B", viewportWidth * 0.78, groundY * 0.34);
      context.globalAlpha = 1;
    } else if (current.style === "explore") {
      for (let layer = 0; layer < 3; layer += 1) {
        context.fillStyle = colors.secondary;
        context.globalAlpha = 0.13 + layer * 0.04;
        context.beginPath();
        context.moveTo(0, groundY);
        for (let x = 0; x <= viewportWidth + 24; x += 24) {
          const wave = Math.sin((x + cameraX * (0.08 + layer * 0.04)) / (56 + layer * 17) + layer) * (12 + layer * 5);
          context.lineTo(x, groundY * (0.58 + layer * 0.08) + wave);
        }
        context.lineTo(viewportWidth, groundY);
        context.closePath();
        context.fill();
      }
      context.globalAlpha = 0.58;
      for (let index = 0; index < 7; index += 1) {
        const x = ((index * 177 - cameraX * 0.12) % (viewportWidth + 100) + viewportWidth + 100) % (viewportWidth + 100);
        const y = groundY * 0.29 + Math.sin(timestamp / 900 + index) * 18 + index * 6;
        context.strokeStyle = index % 2 ? colors.accent : colors.secondary;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, y, 14 + (index % 3) * 5, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = colors.accent;
        context.beginPath();
        context.arc(x, y, 3, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    } else {
      context.strokeStyle = colors.accent;
      context.globalAlpha = 0.14;
      for (let x = -(cameraX % 46); x < viewportWidth; x += 46) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, groundY);
        context.stroke();
      }
      for (let y = 24; y < groundY; y += 38) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(viewportWidth, y);
        context.stroke();
      }
      context.globalAlpha = 0.72;
      context.fillStyle = colors.secondary;
      context.font = "700 18px Segoe UI, sans-serif";
      ["π", "3 × 4", "∑", "90°", "x + 2"].forEach((symbol, index) => {
        const x = ((index * 173 - cameraX * 0.16) % (viewportWidth + 100) + viewportWidth + 100) % (viewportWidth + 100);
        context.fillText(symbol, x, groundY * (0.25 + (index % 3) * 0.13));
      });
      context.globalAlpha = 0.34;
      const ballX = viewportWidth * 0.78;
      const ballY = groundY * 0.36;
      context.strokeStyle = colors.secondary;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ballX, ballY, 22 + Math.sin(timestamp / 500) * 2, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(ballX, ballY, 11, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(ballX - 20, ballY);
      context.lineTo(ballX + 20, ballY);
      context.moveTo(ballX, ballY - 20);
      context.lineTo(ballX, ballY + 20);
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  function drawGround() {
    const colors = levels[levelIndex].colors;
    context.fillStyle = colors.ground;
    context.fillRect(0, groundY, viewportWidth, viewportHeight - groundY);
    context.strokeStyle = colors.accent;
    context.globalAlpha = 0.8;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, groundY);
    context.lineTo(viewportWidth, groundY);
    context.stroke();
    context.globalAlpha = 0.15;
    for (let x = -(cameraX % 38); x < viewportWidth; x += 38) {
      context.beginPath();
      context.moveTo(x, groundY + 10);
      context.lineTo(x - 15, viewportHeight);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function drawObstacle(obstacle, timestamp) {
    const current = levels[levelIndex];
    const colors = current.colors;
    const x = obstacle.x - cameraX;
    const y = obstacle.y;
    const color = obstacle.accent ? colors.danger : colors.secondary;
    if (x + obstacle.width < -8 || x > viewportWidth + 8) return;

    if (obstacle.type === "book") {
      drawRoundRect(x, y + 3, obstacle.width, obstacle.height - 3, 5);
      context.fillStyle = color;
      context.fill();
      context.fillStyle = colors.accent;
      context.fillRect(x + obstacle.width * 0.22, y + 6, 3, obstacle.height - 10);
      context.globalAlpha = 0.58;
      context.fillRect(x + obstacle.width * 0.38, y + 11, obstacle.width * 0.45, 2);
      context.globalAlpha = 1;
    } else if (obstacle.type === "pencil") {
      drawRoundRect(x + obstacle.width * 0.25, y, obstacle.width * 0.5, obstacle.height, 5);
      context.fillStyle = colors.accent;
      context.fill();
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x + obstacle.width * 0.25, y + 7);
      context.lineTo(x + obstacle.width * 0.5, y);
      context.lineTo(x + obstacle.width * 0.75, y + 7);
      context.closePath();
      context.fill();
    } else if (obstacle.type === "cap") {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x, y + obstacle.height * 0.4);
      context.lineTo(x + obstacle.width * 0.5, y);
      context.lineTo(x + obstacle.width, y + obstacle.height * 0.4);
      context.lineTo(x + obstacle.width * 0.5, y + obstacle.height * 0.75);
      context.closePath();
      context.fill();
      context.fillRect(x + obstacle.width * 0.28, y + obstacle.height * 0.68, obstacle.width * 0.44, obstacle.height * 0.16);
      context.strokeStyle = colors.accent;
      context.beginPath();
      context.moveTo(x + obstacle.width * 0.85, y + obstacle.height * 0.4);
      context.lineTo(x + obstacle.width * 0.9, y + obstacle.height * 0.85);
      context.stroke();
    } else if (obstacle.type === "orbit") {
      context.strokeStyle = colors.accent;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x + obstacle.width / 2, y + obstacle.height / 2, obstacle.width * 0.38, timestamp / 700, timestamp / 700 + Math.PI * 1.65);
      context.stroke();
      context.fillStyle = color;
      context.beginPath();
      context.arc(x + obstacle.width / 2, y + obstacle.height / 2, obstacle.width * 0.26, 0, Math.PI * 2);
      context.fill();
    } else if (obstacle.type === "node") {
      context.strokeStyle = colors.accent;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x + 5, y + obstacle.height * 0.7);
      context.lineTo(x + obstacle.width / 2, y + 5);
      context.lineTo(x + obstacle.width - 5, y + obstacle.height * 0.7);
      context.stroke();
      [x + 5, x + obstacle.width / 2, x + obstacle.width - 5].forEach((nodeX, index) => {
        context.fillStyle = index === 1 ? color : colors.accent;
        context.beginPath();
        context.arc(nodeX, index === 1 ? y + 5 : y + obstacle.height * 0.7, 6, 0, Math.PI * 2);
        context.fill();
      });
    } else if (obstacle.type === "tablet") {
      drawRoundRect(x + 3, y, obstacle.width - 6, obstacle.height, 7);
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = colors.accent;
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = colors.ground;
      context.fillRect(x + 9, y + 8, obstacle.width - 18, obstacle.height - 17);
      context.fillStyle = colors.accent;
      context.beginPath();
      context.arc(x + obstacle.width / 2, y + obstacle.height - 5, 2, 0, Math.PI * 2);
      context.fill();
    } else if (obstacle.type === "leaf") {
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(x + obstacle.width / 2, y + obstacle.height / 2, obstacle.width * 0.4, obstacle.height * 0.48, -0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = colors.accent;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + obstacle.width * 0.25, y + obstacle.height * 0.78);
      context.lineTo(x + obstacle.width * 0.73, y + obstacle.height * 0.22);
      context.stroke();
    } else if (obstacle.type === "equation") {
      drawRoundRect(x, y + 4, obstacle.width, obstacle.height - 4, 7);
      context.fillStyle = color;
      context.fill();
      context.fillStyle = colors.ground;
      context.font = "800 18px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText("3 + 2", x + obstacle.width / 2, y + obstacle.height * 0.63);
      context.textAlign = "start";
    } else if (obstacle.type === "ball") {
      context.fillStyle = color;
      context.beginPath();
      context.arc(x + obstacle.width / 2, y + obstacle.height / 2, Math.min(obstacle.width, obstacle.height) * 0.48, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = colors.accent;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + obstacle.width * 0.5, y + 3);
      context.lineTo(x + obstacle.width * 0.5, y + obstacle.height - 3);
      context.moveTo(x + 3, y + obstacle.height * 0.5);
      context.lineTo(x + obstacle.width - 3, y + obstacle.height * 0.5);
      context.stroke();
    } else {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x + obstacle.width / 2, y);
      context.lineTo(x + obstacle.width, y + obstacle.height);
      context.lineTo(x, y + obstacle.height);
      context.closePath();
      context.fill();
      context.strokeStyle = colors.accent;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawCheckpoints() {
    const colors = levels[levelIndex].colors;
    levels[levelIndex].checkpoints.forEach((point, index) => {
      const x = worldWidth * point - cameraX;
      if (x < -20 || x > viewportWidth + 20) return;
      context.strokeStyle = index < checkpointIndex ? colors.accent : "rgba(237, 246, 247, 0.38)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, groundY);
      context.lineTo(x, groundY - 46);
      context.stroke();
      context.fillStyle = index < checkpointIndex ? colors.accent : "rgba(237, 246, 247, 0.42)";
      context.beginPath();
      context.moveTo(x, groundY - 46);
      context.lineTo(x + 15, groundY - 39);
      context.lineTo(x, groundY - 32);
      context.closePath();
      context.fill();
    });
  }

  function drawFinish() {
    const colors = levels[levelIndex].colors;
    const x = worldWidth - player.width - 22 - cameraX;
    if (x < -32 || x > viewportWidth + 32) return;
    context.strokeStyle = colors.accent;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, groundY);
    context.lineTo(x, groundY - 62);
    context.stroke();
    context.fillStyle = colors.accent;
    context.beginPath();
    context.moveTo(x, groundY - 62);
    context.lineTo(x + 27, groundY - 52);
    context.lineTo(x, groundY - 42);
    context.closePath();
    context.fill();
    context.globalAlpha = 0.35;
    context.beginPath();
    context.arc(x, groundY - 62, 9 + Math.sin(performance.now() / 160) * 2, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawPlayer(timestamp) {
    if (timestamp < hitUntil && Math.floor(timestamp / 75) % 2 === 0) return;
    const x = player.x - cameraX;
    const y = player.y;
    const running = heldKeys.has("right") || heldKeys.has("left");
    const step = running && player.grounded ? Math.sin(timestamp / 55) * 2.5 : 0;

    context.fillStyle = "rgba(75, 224, 166, 0.16)";
    context.beginPath();
    context.ellipse(x + player.width / 2, groundY + 2, 18, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#b8f5df";
    context.beginPath();
    context.arc(x + player.width / 2, y + 9, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#0b1727";
    context.fillRect(x + player.width / 2 + 1, y + 7, 7, 4);
    drawRoundRect(x + 4, y + 17, 22, 17, 5);
    context.fillStyle = "#4be0a6";
    context.fill();
    context.fillStyle = "#58bfe8";
    context.fillRect(x + 10, y + 21, 10, 3);
    context.strokeStyle = "#b8f5df";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x + 10, y + 33);
    context.lineTo(x + 9 - step, y + 39);
    context.moveTo(x + 20, y + 33);
    context.lineTo(x + 21 + step, y + 39);
    context.stroke();
    context.lineCap = "butt";
  }

  function drawScene(timestamp) {
    if (!viewportWidth || !viewportHeight) return;
    context.clearRect(0, 0, viewportWidth, viewportHeight);
    drawBackground(timestamp);
    drawGround();
    drawCheckpoints();
    obstacleList().forEach((obstacle) => drawObstacle(obstacle, timestamp));
    drawFinish();
    drawPlayer(timestamp);
  }

  function gameLoop(timestamp) {
    if (state !== "playing") {
      animationFrame = 0;
      return;
    }
    const delta = lastFrameTime ? Math.min((timestamp - lastFrameTime) / 1000, 0.04) : 0;
    lastFrameTime = timestamp;
    updateGame(delta, timestamp);
    drawScene(timestamp);
    if (state === "playing") animationFrame = requestAnimationFrame(gameLoop);
    else animationFrame = 0;
  }

  function keyForEvent(event) {
    if (event.key === "ArrowLeft") return "left";
    if (event.key === "ArrowRight") return "right";
    if (event.key === "ArrowUp" || event.key === " " || event.key === "Spacebar") return "jump";
    return "";
  }

  document.addEventListener("keydown", (event) => {
    if (gameShell.hidden || state !== "playing") return;
    if (blockedKeys.has(event.key)) event.preventDefault();
    if (event.key === "Escape") {
      pauseGame();
      return;
    }

    const key = keyForEvent(event);
    if (!key) return;
    if (key === "jump") {
      if (!event.repeat) jumpQueued = true;
    } else if (!event.repeat || heldKeys.has(key)) {
      heldKeys.add(key);
    }
  }, { signal: abortController.signal });

  document.addEventListener("keyup", (event) => {
    const key = keyForEvent(event);
    if (key) heldKeys.delete(key);
  }, { signal: abortController.signal });

  window.addEventListener("blur", () => heldKeys.clear(), { signal: abortController.signal });
  window.addEventListener("resize", resizeCanvas, { signal: abortController.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pauseGame();
  }, { signal: abortController.signal });

  document.querySelectorAll("[data-control]").forEach((button) => {
    const key = button.dataset.control;
    const press = (event) => {
      event.preventDefault();
      if (state !== "playing") return;
      if (key === "jump") jumpQueued = true;
      else heldKeys.add(key);
      if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
    };
    const release = () => heldKeys.delete(key);
    button.addEventListener("pointerdown", press, { signal: abortController.signal });
    button.addEventListener("pointerup", release, { signal: abortController.signal });
    button.addEventListener("pointercancel", release, { signal: abortController.signal });
    button.addEventListener("lostpointercapture", release, { signal: abortController.signal });
    button.addEventListener("contextmenu", (event) => event.preventDefault(), { signal: abortController.signal });
  });

  startButton.addEventListener("click", startJourney, { signal: abortController.signal });
  pauseButton.addEventListener("click", pauseGame, { signal: abortController.signal });
  restartButton.addEventListener("click", restartLevel, { signal: abortController.signal });
  continueButtons.forEach((button) => {
    button.addEventListener("click", () => continueToLevel(Number(button.dataset.continueLevel)), { signal: abortController.signal });
  });
  if (replayButton) replayButton.addEventListener("click", replayJourney, { signal: abortController.signal });

  window.addEventListener("pagehide", () => {
    clearAnimation();
    window.clearTimeout(toastTimeout);
    abortController.abort();
  }, { once: true });

  restoreUnlocks();
})();
