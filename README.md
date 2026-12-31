# sysadminsuite.com

sysadminsuite.com is a compact collection of practical IT tools for everyday use in system administration, infrastructure work, and technical operations. The project brings together small but useful helpers in one simple overview so common tasks can be solved quickly without switching between multiple websites or manual calculations.

The project is intentionally lightweight: the site uses plain HTML, CSS, and JavaScript without frameworks or npm dependencies. Deployment uses a small Python build to generate static SEO pages; routine local development does not require running that build.

## Overview

The goal is to combine the little utilities that appear again and again in real-world technical work into one place. Instead of relying on scattered online tools or memorized formulas, users can access a focused set of helpers in a clean browser-based interface.

The current project includes tools such as:

- number and base conversions
- time and work-time calculations
- encoding and decoding helpers
- a searchable overview of available utilities with collapsible categories, favorites (reorderable) and a light/dark mode; these settings are saved only in your browser

Everything is designed to work directly in the browser and to be easy to host on a simple static website.

The MAC Vendor Lookup loads vendor data from the public [sysadminsuite-data repository](https://github.com/TimonW-Dev/sysadminsuite-data).
It requests only the shard matching the first two hex characters; the full MAC address stays in your browser.

## Why this project exists

A lot of day-to-day technical work involves small, repetitive tasks: converting values, calculating durations, checking formats, or transforming data. These tasks are usually quick, but they are often spread across different tools, websites, or manual methods. sysadminsuite.com aims to bring these everyday helpers together in a single, low-friction experience.

The project focuses on the following principles:

- speed: simple tools that work instantly
- clarity: no unnecessary setup or complex UI
- accessibility: usable directly in the browser
- independence: no framework or heavy infrastructure required
- maintainability: easy to understand and extend

This makes it valuable for sysadmins, developers, students, and anyone who regularly works with technical values and quick conversions.

## Repository map

| Location | Purpose |
| --- | --- |
| `index.html` | Main overview: tool tiles, search, favorites and the all-tools offline download button |
| `tool.html` | Shared source shell for the Live Server tool preview and generated production tool pages |
| `tools/config.js` | Tool/category registration, display order, tile size, optional CSS and offline capability flag |
| `tools/<name>/tool.js` | Tool title, description, search tags and browser-side tool implementation |
| `tools/<name>/tool.css` | Optional styles used only by that tool |
| `tools/catalog.json` | Additional visible SEO explanations for generated tool pages |
| `assets/css/`, `assets/js/` | Shared site styles and browser functionality |
| `pages/` | Downloads, API disclosure and legal/information pages |
| `scripts/build_site.py` | Generates and validates the deployable SEO site in `dist/` |
| `scripts/build_offline_preview.py` | Generates standalone offline-download HTML files and a ZIP in `offline-preview/` |
| `.github/workflows/` | GitHub Actions for the Pages site and offline-package publishing |
| `docs/` | Architecture and contributor/tool-development guidance |
| `404.html`, `CNAME`, `robots.txt` | GitHub Pages error page, custom-domain setting and crawler rules; the build generates the sitemap |
| `dist/`, `offline-preview/` | Generated local output; ignored by Git and not edited or committed |

Tool modules are registered in `tools/config.js`. The tool slug is also used for its folder and URL. See [docs/architecture.md](docs/architecture.md) for how source files, generated pages, workflows and the data repository fit together, and [docs/tool-guide.md](docs/tool-guide.md) for adding a tool.

## Run locally

This is a static frontend with JavaScript ES modules, so serve it over HTTP during development rather than opening files with `file://`. Use the VS Code Live Server extension:

- open the project in VS Code
- start Live Server
- visit http://127.0.0.1:5500/

Normal development continues against the source tree and the quick `tool.html?name=...` Live Server preview; no extra local build is required. Pull requests are automatically checked by the static-site build. To inspect the generated production routes locally, optionally run `python3 scripts/build_site.py` and open `http://127.0.0.1:5500/dist/`.

## Site build and deployment

The source files in this repository are authoritative. The `Build and deploy site` workflow builds `dist/` on pull requests targeting `main` and validates the generated pages, but does not publish pull requests. A push to `main` builds and deploys that output to GitHub Pages; a manual workflow run deploys only when run on `main`. Generated production URLs use `/tools/<name>/`, while `tool.html?name=<name>` remains the quick development preview. The repository's Pages source must be set to **GitHub Actions**.

## Offline downloads and data repository

The [Offline downloads page](pages/downloads.html) offers the ZIP containing all tools and individual standalone HTML downloads. The home page and each tool page also provide download buttons. The files are generated from the registered tool modules, shared/tool CSS, theme script and `LICENSE`; each HTML file is self-contained and can be opened locally. Tools marked `offline: true` in `tools/config.js` work without a network connection. Other tools are included too, but are labeled as requiring internet access because they need external data or links.

The public [sysadminsuite-data repository](https://github.com/TimonW-Dev/sysadminsuite-data) serves two kinds of files: datasets under [`data/`](https://github.com/TimonW-Dev/sysadminsuite-data/tree/main/data) and generated downloads under [`offline/`](https://github.com/TimonW-Dev/sysadminsuite-data/tree/main/offline).

- `data/`: public JSON datasets used by network tools such as MAC Vendor Lookup and Port Lookup. The tools request relevant dataset files from the browser; see [pages/apis.html](pages/apis.html) for the contacted hosts and data disclosures.
- `offline/`: generated individual tool HTML files and `offline-tools.zip`, fetched when a user clicks a download button. Tool input is not included in these download requests.

The `Publish offline package` workflow builds the files from this repository and publishes them to `sysadminsuite-data/offline/` after relevant changes reach `main` (or on a manual run on `main`). It uses the repository Actions secret `DATA_REPO_DEPLOY_KEY` to write to the data repository. This is separate from the GitHub Pages site deployment. See [docs/architecture.md](docs/architecture.md) for the end-to-end flow.

## Contributing

Contributions are welcome. Please review [CONTRIBUTING.md](CONTRIBUTING.md) and the project documentation in [docs/](docs/) before submitting changes.

The site is provided without warranty. For legal information, see [pages/terms.html](pages/terms.html).

## Note

This project is intentionally simple and practical rather than overly engineered. It is meant to be a useful, lightweight toolkit for everyday technical work: easy to use, easy to understand, and easy to extend.
