# Architecture

```
index.html          overview: search + tiles grouped by category
tool.html           local development preview (tool.html?name=<name>)
tools/<name>/index.html generated, static page for one tool
pages/              downloads, API disclosures, legal and informational pages
assets/css|js|img|icons
  js/app.js         overview: category sections, collapsing, favorites, filtering
  js/theme.js       light/dark switch (classic script in <head>, key sas-theme)
  js/reorder.js     keyboard reordering of favorite tiles
  js/local-state.js localStorage helpers (keys sas-favorites, sas-collapsed)
  js/tool-page.js   standalone tool page
  js/tools.js       shared loader (config + tool modules)
  js/search.js      tile filtering
  js/consent.js     consent modal; asks again when the notice or a legal page changes (hash in localStorage)
  js/contact.js     click-to-reveal email (anti-scraping)
tools/config.js     categories, tool name/category/size/order and optional css paths
tools/<name>/tool.js required ES module per tool (render(el)), used by tile and page
tools/<name>/tool.css   (optional stylesheet; loaded on the overview and tool page)
tools/catalog.json     additional SEO copy used by the static page generator
scripts/build_site.py  static site generator and output validator
docs/               documentation
```

Tool names are lowercase kebab-case slugs used as folder names and in the `name` config field / `?name=` URL parameter. Category IDs remain separate.

Tool titles, descriptions and search tags remain in the `tool.js` modules. `tools/catalog.json` supplies additional visible explanatory copy in each tool's `seo.sections` entry; the generator reads the tool metadata from the modules and combines it with this copy. The slug is the one value repeated between `tools/config.js` and `tools/catalog.json`; the build fails if their registered tool sets do not match.

Run `python3 scripts/build_site.py` to generate and validate a deployable site in `dist/`. Each registered tool gets a static `/tools/<name>/` page with its own title, description, canonical URL and visible explanatory text. The generated page uses `tool.html` as its shared shell, so header and footer changes are made once. The existing `tool.html?name=<name>` route remains the quick Live Server preview; source `index.html` links to that preview, while the build changes its tool links to static routes. The generator also writes `sitemap.xml`, referenced by `robots.txt`.

The local source tree is the editing source of truth; `dist/` is ignored and generated output, not committed HTML. The GitHub Actions workflow runs the generator and its checks for pull requests targeting `main`; merging to `main` runs it again and publishes the resulting `dist/` artifact. Routine tool development does not require a separate local build. Use the local command only when you want to inspect the generated production routes or are changing the generator/template/SEO content and want immediate feedback. To make the CI result a merge gate, require the workflow check in the repository's branch protection settings.

## Shared markup and intentional duplication

- Every generated tool page is rendered from `tool.html`; edit that file once for the tool-page header/footer. The repeated HTML under `dist/tools/<name>/index.html` is generated output and is not maintained by hand.
- The overview (`index.html`), downloads page and informational/legal pages each still contain their own header/footer markup. These are not globally shared partials; similar markup may need corresponding edits on more than one source page.
- The complete Terms of Use text has one source: `pages/terms.html`. The build copies `pages/` unchanged. The short risk/liability disclaimer in the footer is separately repeated in `index.html`, `tool.html` and `pages/downloads.html`; update each copy if its wording changes.
- The static explanatory SEO text is maintained in `tools/catalog.json`; tool titles/descriptions and search tags remain in each `tools/<name>/tool.js`. Do not edit generated HTML in `dist/`.

Hosting: GitHub Pages, custom domain in `CNAME`. ES modules need http(s); use only VS Code Live Server at `http://127.0.0.1:5500/`, not `file://` or another local server.

The `Build and deploy site` workflow validates PRs but deploys only pushes to `main` (and manual runs on `main`). Configure the repository's Pages source as **GitHub Actions** once before the first deployment.

## Offline package build and publishing

`python3 scripts/build_offline_preview.py` reads `tools/config.js`, each registered tool's
`tool.js` and optional `tool.css`, shared CSS/theme code, and `LICENSE`. It writes ignored local
output to `offline-preview/`: an `index.html`, one standalone `<tool-name>.html` per registered
tool, a `LICENSE` copy, and `offline-tools.zip`. The ZIP contains the index, all standalone tool
pages and the license. Generated pages inline their CSS and JavaScript, have no module imports,
use relative links to navigate, and include the license text and a source link. This lets users
open downloaded HTML files locally without installing the site or a server.
The current offline builder does not bundle imported ES modules: each registered `tool.js` must
not contain imports, or the offline build fails with an explicit error. Add bundling support before
introducing tool-module imports.

The `offline` flag in `tools/config.js` means the tool's functionality works without a network
connection. It controls the “Works offline” / “Requires internet” labels; it does not exclude a
tool from the generated package. All registered tools are included. A tool marked as requiring
internet may still open and provide whatever functionality does not need its remote data.

The public [`TimonW-Dev/sysadminsuite-data`](https://github.com/TimonW-Dev/sysadminsuite-data)
repository is separate from this source/site repository and has two roles:

- `data/mac-vendors/` and `data/ports/` contain public JSON datasets consumed by MAC Vendor Lookup
  and Port Lookup. These lookups fetch relevant data files from `raw.githubusercontent.com`; the
  exact hosts and requested data are documented in `pages/apis.html`.
- `offline/` contains the generated standalone HTML files and `offline-tools.zip` served to the
  site's download buttons from `raw.githubusercontent.com`. Download requests are made only after
  a click and do not include tool input.

The `Publish offline package` workflow runs on pushes to `main` that change the workflow, offline
builder, `LICENSE`, shared styles/theme or files under `tools/`; it can also be started manually
on `main`. It builds the package, checks out the data repository, replaces its generated HTML/ZIP
files under `offline/`, then commits and pushes only if the generated files changed. The workflow
uses the `DATA_REPO_DEPLOY_KEY` Actions secret for write access; the key is not part of the site
or downloaded files. Routine tool development does not require running this generator locally;
the workflow publishes the package after the change reaches `main`.

The Pages build and the offline-package publishing workflow are independent: the former deploys
the website from `dist/` to GitHub Pages; the latter updates downloadable files in the data
repository. Neither generated directory (`dist/` nor `offline-preview/`) is committed to this
repository.
