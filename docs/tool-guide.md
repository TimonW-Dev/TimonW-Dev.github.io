# Adding a tool

1. Copy `tools/_template` to `tools/<name>` (lowercase, kebab-case slug).
2. Edit `tool.js`: set `title`, `description`, `tags` (used by search) and implement `render(el)`.
3. Add an entry to `tools/config.js`: `{ name: '<name>', category: '<category-id>', size: { w: 1, h: 1 } }`.
   - `w` = columns (1–4), `h` = rows (1–3). Order in the list = order on the page.
   - New category: add `{ id, title }` to `categories` (category IDs remain `id`; tool names use `name`).
4. By default, the tool appears as a tile and opens in the shared `tool.html?name=<name>` Live Server preview. Both use `render(el)`, so make it work at any size.
5. Add a matching `tools` entry to `tools/catalog.json` and provide accurate, useful explanatory copy under `seo.sections`. The build reads the tool title and description from `tool.js`; use the SEO sections for additional page content, not copied metadata.
6. The deployment build generates a static `/tools/<name>/` page from the shared `tool.html` shell. Do not add a custom `index.html` to a registered tool directory; that route is generated.
7. Only when needed, add `tools/<name>/tool.css` and set `css: 'tools/<name>/tool.css'` on the config entry. It is loaded on the overview and tool page.
8. Use external APIs only if needed; list them on `pages/apis.html`.
9. No extra local build is required for routine development: the normal source page and tool behavior can be tested with Live Server. The pull-request workflow builds and validates the generated pages. Optionally run `python3 scripts/build_site.py` and open `http://127.0.0.1:5500/dist/` when changing the generator/template/SEO content or when you want to inspect production routes.
10. Test with the Visual Studio Code “Live Server” extension at `http://127.0.0.1:5500/`; do not open the project via `file://`. When testing, focus on the following:
tiles, dedicated tool pages, keyboard usage, narrow screens, and search.

The offline-package builder currently requires each tool module to be import-free; it inlines the
tool source but does not bundle ES module imports. Add bundling support before introducing imports
in a `tool.js`, or the offline-package publishing workflow will fail.

Tiles can be rendered twice on the overview (category and Favorites), so `render(el)` must not use fixed element ids.

## Button and focus styles

Use the shared classes from `assets/css/base.css` for consistent controls:

- `.button` is the primary action (for example, calculate, download, or look up).
- `.button.button--secondary` is a supporting action (for example, copy, open, add/remove, or settings).
- Add `.button--icon` to either variant for compact icon-only actions; provide an accessible name with `aria-label` and/or `title`.

Use primary buttons for each tool's main task and secondary buttons for supporting actions. Tile actions (open, favorite, and reorder), settings, theme, and download controls use secondary buttons except for download actions. Category disclosure controls intentionally remain text-style buttons. Shared hover behavior is defined in `assets/css/base.css`: primary buttons brighten; secondary buttons shift to the background color and accent border. Hover effects do not move or lift buttons. Use `title` for native tooltips instead of custom hover-only tooltips. Form fields and regular buttons share a 2.625rem minimum height. For shared buttons, keep tool-specific sizing/layout in the tool stylesheet, but do not redefine shared colors, borders, hover, focus, or disabled behavior. Inputs use the shared accent border as their focus indicator in both themes; buttons and links use the shared focus ring.

Keep tools self-contained: tool-specific JavaScript belongs in `tools/<name>/tool.js`, and tool-specific styles belong in `tools/<name>/tool.css`, registered through `css` in `tools/config.js`. Do not add files under `assets/js/` or rules to `assets/css/base.css` or `assets/css/tiles.css` for logic or styles used only by one tool or category, unless deliberately establishing a documented reusable component standard. Add shared JavaScript or global CSS only for functionality or styles genuinely reused across the site, multiple independent tools, or an intentionally standardized shared component.

Use the shared `.tool-info` class from `assets/css/tiles.css` for inline information icons. Place the icon next to the content it explains and provide a concise `title`, matching `aria-label`, `role="img"`, and `tabindex="0"` for hover and keyboard focus.
