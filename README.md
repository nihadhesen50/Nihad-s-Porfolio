# Nihad's Personal Portfolio

## Project Purpose

This repository contains Nihad's static personal portfolio for the SITE 1101: Principles of Information Systems individual project. The website presents Nihad as an aspiring Cybersecurity Specialist and provides a foundation for future About and Projects pages.

The current stage implements the complete Home Page. No unverified qualifications, achievements, or project details have been included.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript

No framework, backend, database, or package installation is required.

## Folder Structure

```text
my portfolio/
├── index.html
├── about.html
├── projects.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── images/
│   └── image.png         # Profile photograph
├── README.md
└── .gitignore
```

## Run Locally

Open `index.html` directly in a browser, or run a local static server from the project folder:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Add a Profile Photograph

Replace the profile photograph by updating the image in:

```text
images/image.png
```

Keep the filename and location unchanged, or update `data-profile-src` in `index.html`. The JavaScript automatically replaces the initials placeholder when the image loads successfully.

## GitHub Pages

1. Open the repository's **Settings** page.
2. Open **Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select the main branch and the `/ (root)` folder.
5. Save the configuration.

The repository is also GitHub Pages-compatible without a build step because `index.html` is at the root.

## Repository

https://github.com/nihadhesen50/Nihad-s-Porfolio