#!/usr/bin/env python3
"""Build the static site with one pre-rendered page for each registered tool."""

from html import escape
from pathlib import Path
import json
import re
import shutil
import sys
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
SITE_URL = "https://sysadminsuite.com"
GENERATED_MARKER = ".nojekyll"
SEO_DATA = ROOT / "tools" / "catalog.json"


def read_source(relative_path):
    return (ROOT / relative_path).read_text(encoding="utf-8")


def field_value(source, field):
    match = re.search(rf'''^  {field}: (['"])(.*?)\1,?$''', source, re.MULTILINE)
    if not match:
        raise ValueError(f"Could not read tool {field} from its module")
    return match.group(2)


def parse_categories(config):
    match = re.search(r"export const categories = \[(.*?)\n\];", config, re.DOTALL)
    if not match:
        raise ValueError("Could not find categories in tools/config.js")
    categories = {}
    for category_id, title in re.findall(
        r"\{\s*id: '([a-z0-9-]+)', title: '([^']+)'\s*\}", match.group(1)
    ):
        categories[category_id] = title
    if not categories:
        raise ValueError("No tool categories found in tools/config.js")
    return categories


def parse_tools(config):
    match = re.search(r"export const tools = \[(.*?)\n\];", config, re.DOTALL)
    if not match:
        raise ValueError("Could not find tools in tools/config.js")
    tools = []
    for block in re.findall(r"(?ms)^  \{\n(.*?)^  \},?$", match.group(1)):
        name = re.search(r"^    name: '([a-z0-9-]+)',?$", block, re.MULTILINE)
        category = re.search(r"^    category: '([a-z0-9-]+)',?$", block, re.MULTILINE)
        if not name or not category:
            raise ValueError("Each registered tool must have a name and category")
        tools.append({"name": name.group(1), "category": category.group(1)})
    if not tools:
        raise ValueError("No registered tools found in tools/config.js")
    return tools


def seo_sections():
    data = json.loads(SEO_DATA.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("tools"), list):
        raise ValueError("tools/catalog.json must contain a tools array")
    entries = {}
    for entry in data["tools"]:
        name = entry.get("name")
        sections = entry.get("seo", {}).get("sections")
        if not isinstance(name, str) or not isinstance(sections, list) or not sections:
            raise ValueError("Each SEO entry needs a name and at least one content section")
        if name in entries:
            raise ValueError(f"Duplicate SEO content for tool {name}")
        entries[name] = sections
    return entries


def render_seo(sections):
    output = ['<section class="prose tool-seo-content" aria-label="About this tool">']
    for section in sections:
        heading = section.get("heading")
        paragraphs = section.get("paragraphs")
        if not isinstance(heading, str) or not heading or not isinstance(paragraphs, list) or not paragraphs:
            raise ValueError("Each SEO section needs a heading and at least one paragraph")
        output.append(f"  <section><h2>{escape(heading)}</h2>")
        for paragraph in paragraphs:
            if not isinstance(paragraph, str) or not paragraph:
                raise ValueError("SEO paragraphs must be non-empty text")
            output.append(f"    <p>{escape(paragraph)}</p>")
        output.append("  </section>")
    output.append("</section>")
    return "\n".join(output)


def rewrite_root_paths(html):
    def prefix_path(match):
        attribute, value = match.groups()
        if value == "./":
            value = ""
        elif value.startswith("../"):
            raise ValueError(f"Unexpected parent-relative path in tool page template: {value}")
        return f'{attribute}="../../{value}"'

    return re.sub(
        r'\b(href|src)="(?!/|#|https?://|data:)([^"]+)"',
        prefix_path,
        html,
    )


def render_page(template, tool, category_title, sections):
    module = read_source(f"tools/{tool['name']}/tool.js")
    title = field_value(module, "title")
    description = field_value(module, "description")
    canonical = f"{SITE_URL}/tools/{tool['name']}/"
    metadata = (
        f'<link rel="canonical" href="{escape(canonical, quote=True)}">\n'
        f'  <meta property="og:title" content="{escape(title, quote=True)} – sysadminsuite.com">\n'
        f'  <meta property="og:description" content="{escape(description, quote=True)}">\n'
        f'  <meta property="og:url" content="{escape(canonical, quote=True)}">'
    )

    replacements = {
        '<title>Tool – sysadminsuite.com</title>':
            f"<title>{escape(title)} – sysadminsuite.com</title>",
        '<meta name="description" content="Interactive system administration tools.">':
            f'<meta name="description" content="{escape(description, quote=True)}">',
        '<meta name="robots" content="noindex">': metadata,
        '<body data-root="" data-tool-page-base="tool.html?name=" data-tool-name="">':
            f'<body data-root="../../" data-tool-page-base="tools/" data-tool-name="{escape(tool["name"], quote=True)}">',
        '<h1 id="tool-title">Loading…</h1>':
            f'<h1 id="tool-title">{escape(title)}</h1>',
        '<span id="tool-category"></span>':
            f'<span id="tool-category">{escape(category_title)}</span>',
        '<p id="tool-desc" class="desc"></p>':
            f'<p id="tool-desc" class="desc">{escape(description)}</p>',
        '<!-- TOOL_SEO_CONTENT -->': render_seo(sections),
    }

    page = template
    for source, replacement in replacements.items():
        if page.count(source) != 1:
            raise ValueError(f"Tool template must contain exactly one {source!r}")
        page = page.replace(source, replacement, 1)
    return rewrite_root_paths(page)


def copy_site_files(configured_tools):
    if OUTPUT.exists():
        marker = OUTPUT / GENERATED_MARKER
        if not marker.is_file():
            raise RuntimeError(f"Refusing to overwrite non-generated output directory: {OUTPUT}")
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir(parents=True)
    (OUTPUT / GENERATED_MARKER).write_text("", encoding="utf-8")

    for name in ("index.html", "tool.html", "404.html", "CNAME", "favicon.svg", "robots.txt"):
        shutil.copy2(ROOT / name, OUTPUT / name)
    for name in ("assets", "pages"):
        shutil.copytree(ROOT / name, OUTPUT / name)
    (OUTPUT / "tools").mkdir()
    shutil.copy2(ROOT / "tools" / "config.js", OUTPUT / "tools" / "config.js")
    for tool in configured_tools:
        source = ROOT / "tools" / tool["name"]
        if (source / "index.html").exists():
            raise ValueError(f"{tool['name']} has a custom index.html; generated SEO routes would conflict")
        shutil.copytree(source, OUTPUT / "tools" / tool["name"])


def update_generated_links():
    for relative_path in ("index.html", "tool.html", "pages/downloads.html"):
        path = OUTPUT / relative_path
        html = path.read_text(encoding="utf-8")
        html = html.replace('data-tool-page-base="tool.html?name="', 'data-tool-page-base="tools/"')
        path.write_text(html, encoding="utf-8")


def write_sitemap(configured_tools):
    urls = [f"{SITE_URL}/"]
    urls.extend(f"{SITE_URL}/tools/{tool['name']}/" for tool in configured_tools)
    urls.extend(
        f"{SITE_URL}/pages/{name}.html"
        for name in ("downloads", "imprint", "privacy", "terms", "apis")
    )
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in urls)
        + "</urlset>\n"
    )
    (OUTPUT / "sitemap.xml").write_text(sitemap, encoding="utf-8")


def validate_output(configured_tools):
    for tool in configured_tools:
        url = f"{SITE_URL}/tools/{tool['name']}/"
        page_path = OUTPUT / "tools" / tool["name"] / "index.html"
        page = page_path.read_text(encoding="utf-8")
        if "{{" in page or "TOOL_SEO_CONTENT" in page or 'name="robots" content="noindex"' in page:
            raise ValueError(f"Unresolved template marker or noindex directive in {page_path}")
        if f'<link rel="canonical" href="{url}">' not in page:
            raise ValueError(f"Missing canonical URL in {page_path}")
        if 'id="tool-title">' not in page or "tool-seo-content" not in page:
            raise ValueError(f"Missing static tool content in {page_path}")

        page_url = url
        for link in re.findall(r'\b(?:href|src)="([^"]+)"', page):
            if link.startswith(("#", "https://", "http://", "data:")):
                continue
            target = urlparse(urljoin(page_url, link)).path
            target_path = OUTPUT / target.lstrip("/")
            if target.endswith("/"):
                target_path /= "index.html"
            if not target_path.is_file():
                raise ValueError(f"Broken generated link in {page_path}: {link}")

    sitemap = (OUTPUT / "sitemap.xml").read_text(encoding="utf-8")
    if sitemap.count("<loc>") != len(configured_tools) + 6:
        raise ValueError("Sitemap URL count does not match the generated pages")


def main():
    config = read_source("tools/config.js")
    categories = parse_categories(config)
    tools = parse_tools(config)
    sections_by_name = seo_sections()
    names = {tool["name"] for tool in tools}
    if names != set(sections_by_name):
        missing = sorted(names - set(sections_by_name))
        extra = sorted(set(sections_by_name) - names)
        raise ValueError(f"SEO content does not match registered tools; missing={missing}, extra={extra}")
    for tool in tools:
        if tool["category"] not in categories:
            raise ValueError(f'{tool["name"]} uses unknown category {tool["category"]}')
        if not (ROOT / "tools" / tool["name"] / "tool.js").is_file():
            raise ValueError(f'{tool["name"]} has no tool.js module')

    copy_site_files(tools)
    update_generated_links()
    template = read_source("tool.html")
    for tool in tools:
        page = render_page(template, tool, categories[tool["category"]], sections_by_name[tool["name"]])
        target = OUTPUT / "tools" / tool["name"] / "index.html"
        target.write_text(page, encoding="utf-8")
    write_sitemap(tools)
    validate_output(tools)
    print(f"Built and validated {len(tools)} tool pages in {OUTPUT}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, json.JSONDecodeError, RuntimeError) as error:
        print(f"Site build failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error
