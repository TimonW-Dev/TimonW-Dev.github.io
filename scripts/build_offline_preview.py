#!/usr/bin/env python3
"""Build a flat, self-contained HTML preview for the registered tools."""

from html import escape
from pathlib import Path
import re
import zipfile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "offline-preview"
REPOSITORY_URL = "https://github.com/TimonW-Dev/TimonW-Dev.github.io"
LICENSE_STYLES = """
.offline-license summary { cursor: pointer; }
.offline-license pre {
  max-width: 100%;
  max-height: 24rem;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: .78rem;
}
"""


def read_source(relative_path):
    return (ROOT / relative_path).read_text(encoding="utf-8")


def inline_safe(source, tag):
    if re.search(fr"</{tag}(?:\s|>)", source, re.IGNORECASE):
        raise ValueError(f"Cannot safely inline a {tag} terminator")
    return source


def field_value(source, field):
    match = re.search(rf'''^  {field}: (['"])(.*?)\1,?$''', source, re.MULTILINE)
    if not match:
        raise ValueError(f"Could not read tool {field} from its module")
    return match.group(2)


def make_tool_script(slug, source):
    if re.search(r"^[ \t]*import\b", source, re.MULTILINE):
        raise ValueError(f"{slug} has module imports; this preview builder cannot bundle them")

    default_export = r"^[ \t]*export\s+default\s+"
    if len(re.findall(default_export, source, re.MULTILINE)) != 1:
        raise ValueError(f"{slug} must have exactly one default export")

    script = re.sub(
        default_export,
        "const offlineTool = ",
        source,
        count=1,
        flags=re.MULTILINE,
    )
    script = re.sub(
        r"^([ \t]*)export\s+(?=(?:async\s+)?function\b)",
        r"\1",
        script,
        flags=re.MULTILINE,
    )
    if re.search(r"^[ \t]*export\b", script, re.MULTILINE):
        raise ValueError(f"{slug} contains unsupported module exports")

    script += "\nofflineTool.render(document.getElementById('tool-body'));"
    return inline_safe(script, "script")


def configured_tools(config):
    entries = []
    for block in re.findall(r"(?ms)^  \{\n(.*?)^  \},?$", config):
        name_match = re.search(r"^    name: '([a-z0-9-]+)',?$", block, re.MULTILINE)
        if not name_match:
            continue
        offline_match = re.search(r"^    offline: (true|false),?$", block, re.MULTILINE)
        if not offline_match:
            raise ValueError(f"{name_match.group(1)} must declare offline: true or false")
        entries.append((name_match.group(1), offline_match.group(1) == "true"))
    return entries


def document(title, styles, theme_script, body, app_script=""):
    inline_app = ""
    if app_script:
        inline_app = f"""  <script>
{app_script}
  </script>
"""
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} – sysadminsuite.com Offline Preview</title>
  <style>
{styles}
  </style>
  <script>
{theme_script}
  </script>
</head>
<body>
{body}
{inline_app}
</body>
</html>
"""


def license_details(license_text):
    return f"""<details class="offline-license">
      <summary>Apache License 2.0 (full text)</summary>
      <pre>{escape(license_text)}</pre>
    </details>"""


def build_tool(slug, offline, base_styles, theme_script, license_text, copyright_notice):
    source = read_source(f"tools/{slug}/tool.js")
    title = field_value(source, "title")
    description = field_value(source, "description")
    tool_styles = ROOT / "tools" / slug / "tool.css"
    styles = base_styles
    if tool_styles.is_file():
        styles += "\n" + read_source(f"tools/{slug}/tool.css")
    styles = inline_safe(styles, "style")

    if not offline and re.search(r"\bfetch\s*\(", source):
        status_note = "This tool loads external data; those lookups require internet access."
    elif not offline:
        status_note = "This tool opens external websites; those actions require internet access."
    else:
        status_note = ""
    status_class = "works-offline" if offline else "requires-internet"
    status_label = "Works offline" if offline else "Requires internet"
    source_url = f"{REPOSITORY_URL}/blob/main/tools/{slug}/tool.js"

    body = f"""  <header>
    <a class="logo" href="index.html">sysadminsuite.com</a>
  </header>
  <main>
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">← Offline tools</a></nav>
    <h1>{escape(title)}</h1>
    <p class="desc">{escape(description)}</p>
    <p class="offline-status {status_class}">{status_label}</p>
    {f'<p class="offline-status-note">{escape(status_note)}</p>' if status_note else ''}
    <div id="tool-body" class="tile tool-page-body body"></div>
  </main>
  <footer>
    <p>Generated and modified offline version of {escape(title)}. Source:
      <a href="{escape(source_url)}">GitHub</a>.</p>
    <p>{escape(copyright_notice)}. Licensed under the Apache License, Version 2.0.</p>
    {license_details(license_text)}
    <p>Use at your own risk. No warranty; liability is excluded to the extent permitted by law.</p>
  </footer>"""
    return {
        "description": description,
        "html": document(title, styles, theme_script, body, make_tool_script(slug, source)),
        "online": not offline,
        "title": title,
    }


def main():
    config = read_source("tools/config.js")
    license_text = read_source("LICENSE")
    copyright_notice = next(
        (line.strip() for line in license_text.splitlines() if line.strip().startswith("Copyright ")),
        None,
    )
    if not copyright_notice:
        raise ValueError("Could not find a copyright notice in LICENSE")
    configured = configured_tools(config)
    if not configured:
        raise ValueError("No registered tools found in tools/config.js")

    base_styles = "\n".join((
        read_source("assets/css/base.css"),
        read_source("assets/css/tiles.css"),
        LICENSE_STYLES,
    ))
    theme_script = inline_safe(read_source("assets/js/theme.js"), "script")
    tools = [
        (slug, build_tool(slug, offline, base_styles, theme_script, license_text, copyright_notice))
        for slug, offline in configured
    ]

    cards = []
    for slug, tool in tools:
        status_class = "requires-internet" if tool["online"] else "works-offline"
        status_label = "Requires internet" if tool["online"] else "Works offline"
        cards.append(f"""    <article class="tile">
      <h2>{escape(tool["title"])}</h2>
      <p class="desc">{escape(tool["description"])}</p>
      <p class="offline-status {status_class}">{status_label}</p>
      <a href="{escape(slug)}.html">Open {escape(tool["title"])}</a>
    </article>""")

    index_body = f"""  <header>
    <a class="logo" href="index.html">sysadminsuite.com</a>
  </header>
  <main>
    <h1>Offline preview</h1>
    <p>Each tool is a standalone HTML file with inline CSS and JavaScript. Some tools need internet access for external data or links.</p>
    <div class="grid">
{chr(10).join(cards)}
    </div>
  </main>
  <footer>
    <p>Generated and modified offline index for sysadminsuite.com. Source:
      <a href="{REPOSITORY_URL}">GitHub</a>.</p>
    <p>{escape(copyright_notice)}. Licensed under the Apache License, Version 2.0.</p>
    {license_details(license_text)}
    <p>Use at your own risk. No warranty; liability is excluded to the extent permitted by law.</p>
  </footer>"""

    OUTPUT.mkdir(exist_ok=True)
    (OUTPUT / "LICENSE").write_text(license_text, encoding="utf-8")
    (OUTPUT / "index.html").write_text(
        document("Offline preview", base_styles, theme_script, index_body),
        encoding="utf-8",
    )
    for slug, tool in tools:
        (OUTPUT / f"{slug}.html").write_text(tool["html"], encoding="utf-8")

    archive_paths = [OUTPUT / "index.html"]
    archive_paths.extend(OUTPUT / f"{slug}.html" for slug, _ in tools)
    archive_paths.append(OUTPUT / "LICENSE")
    with zipfile.ZipFile(
        OUTPUT / "offline-tools.zip",
        "w",
        compression=zipfile.ZIP_DEFLATED,
        compresslevel=9,
    ) as archive:
        for path in archive_paths:
            item = zipfile.ZipInfo(path.name, date_time=(2020, 1, 1, 0, 0, 0))
            item.compress_type = zipfile.ZIP_DEFLATED
            item.external_attr = 0o100644 << 16
            archive.writestr(item, path.read_bytes())

    print(f"Built {len(tools)} tool pages, an index and an archive in {OUTPUT}")


if __name__ == "__main__":
    main()
