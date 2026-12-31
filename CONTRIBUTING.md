# Contributing

Thanks for your interest in contributing to sysadminsuite.com! Fork the repo, create a branch, and open a pull request.

### Adding a tool

Copy `tools/_template/` to `tools/<name>/`, edit `tool.js`, and add `{ name, category, size }` to `tools/config.js`. Use a lowercase kebab-case name slug. Add matching explanatory copy under that tool's `seo.sections` in `tools/catalog.json`; the deployment build creates its static `/tools/<name>/` page. The shared `tool.html?name=<name>` page remains the quick Live Server preview. See the [tool guide](docs/tool-guide.md).

### A few project guidelines

- Use plain HTML, CSS and JS (ES modules)—no frameworks or npm dependencies. A Python build creates static pages for deployment; running it locally is optional.
- The Pages workflow builds and validates the generated routes on pull requests; routine tool changes do not require a separate local build. The generated `dist/` output is not committed.
- Generated tool pages share `tool.html` as their source shell. The home, downloads and legal pages still have separately maintained headers/footers. The full terms text is only in `pages/terms.html`; the short footer disclaimer is repeated in `index.html`, `tool.html` and `pages/downloads.html`.
- Each tool gets one tile and a generated static page from the shared `tool.html` shell. Do not add a custom `index.html` to a registered tool directory. A `tool.css` is optional.
- Keep tool-specific JavaScript in `tools/<name>/tool.js` and tool-specific styles in `tools/<name>/tool.css`, registering the stylesheet with `css` in `tools/config.js`. Do not add files under `assets/js/` or rules to global CSS for logic or styles used only by one tool or category, unless deliberately establishing a documented reusable component standard. Add shared JavaScript or global CSS only for functionality or styles genuinely reused across the site, multiple independent tools, or an intentionally standardized shared component.
- Use the shared `.tool-info` class from `assets/css/tiles.css` for inline information icons. Place it next to the content it explains and provide a concise `title`, matching `aria-label`, `role="img"`, and `tabindex="0"` for hover and keyboard focus.
- Prefer local computation.
- Using an API or third-party service? Check the provider's terms, privacy policy and data handling, confirm it uses HTTPS and doesn't need a committed secret / API key, and make sure it fits the project rules and users' privacy expectations.
- Document every external data service in `pages/apis.html`. Include the service host, the precise user data sent and a link to the provider. Disclose data use in the tool, handle request failures clearly, and verify it contacts only documented hosts. No third-party scripts, fonts, CDNs, trackers or analytics.
- No cookies, trackers or third-party scripts/CDNs.
- Use `textContent`, never `innerHTML`, with user input.

We recommend testing with the Visual Studio Code “Live Server” extension at the following URL: `http://127.0.0.1:5500/`. Other live servers also work. When testing, focus on the following:
tiles, dedicated tool pages, keyboard usage, narrow screens, and search.

For the layout, see [docs/architecture.md](docs/architecture.md).
