const menuToggle = document.querySelector(".menu-toggle");
const navMenu = document.querySelector(".nav-menu");
const header = document.querySelector("[data-header]");

function closeMenu() {
  if (!menuToggle || !navMenu) return;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
  navMenu.classList.remove("open");
  document.body.classList.remove("menu-open");
}

if (menuToggle && navMenu) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Open navigation menu" : "Close navigation menu");
    navMenu.classList.toggle("open", !isOpen);
    document.body.classList.toggle("menu-open", !isOpen);
  });

  navMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 760) closeMenu();
  });
}

if (header) {
  const updateHeader = () => {
    header.classList.toggle("scrolled", window.scrollY > 12);
  };

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });
}

const profilePhoto = document.querySelector("[data-profile-photo]");
const profilePlaceholder = document.querySelector("[data-profile-placeholder]");

if (profilePhoto && profilePlaceholder) {
  const profileSource = profilePhoto.dataset.profileSrc;
  const showProfilePhoto = () => {
    profilePhoto.classList.add("loaded");
    profilePlaceholder.hidden = true;
  };

  profilePhoto.addEventListener("load", showProfilePhoto);
  profilePhoto.addEventListener("error", () => {
    profilePhoto.classList.remove("loaded");
    profilePlaceholder.hidden = false;
  });

  profilePhoto.src = profileSource;
}

document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = new Date().getFullYear();
});