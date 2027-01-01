---
name: add-tool
description: Add a new tool tile and its standard page to sysadminsuite.com (e.g. converter, calculator, lookup). Use when asked to create, extend or register a tool in the tools config.
---

# Add a tool

Stack: plain HTML, CSS, JavaScript (ES modules), with a standard-library Python build for static SEO pages. No frameworks or npm dependencies. One tool = one tile on the overview plus a generated `/tools/<name>/` page; `tool.html?name=<name>` is the Live Server preview.

## Steps
1. Copy the template: `tools/_template/` → `tools/<name>/` (lowercase kebab-case name slug).
2. Edit `tools/<name>/tool.js`: set `title`, `description`, `tags` (used by search) and implement `render(el)` (must work as a small tile and on the full page).
3. Add `{ name, category, size: { w, h } }` to `tools/config.js` (`w` 1–4 columns, `h` 1–3 rows); add a category to `categories` if needed.
4. Add a matching `tools` entry to `tools/catalog.json` with `seo.sections` containing accurate visible explanatory text. The generator reads the title and description from `tool.js`; use the SEO sections for additional page content.
5. Only when needed, add `tools/<name>/tool.css` and set `css: 'tools/<name>/tool.css'` in `tools/config.js`.
6. No additional local build is required for routine tool development: use the normal Live Server preview. Pull requests are built and validated automatically. Optionally run `python3 scripts/build_site.py` and inspect `/dist/` when changing the SEO template/content or build script.
7. Shared helpers go to `assets/js/`, shared styles to `assets/css/tiles.css`. Keep the tool otherwise self-contained.
8. If the tool contacts an external service, follow the `document-api` skill in the same change.
9. Test with the `test-locally` skill.

## Rules
- Compute locally in the browser whenever possible.
- Use `textContent`, never `innerHTML`, for user input and results.
- Give every input an `aria-label` or `<label>`; keep it keyboard usable and responsive on narrow screens.
- Never write the contact email or personal data into HTML/JS; use `assets/js/contact.js`.
- No cookies, trackers, CDNs or third-party scripts.
- Any reused code or asset must be compatible with Apache License 2.0; preserve its copyright and license notices and document separate third-party licensing where required.
- UI language is English. Keep code small; comment only where unclear.
