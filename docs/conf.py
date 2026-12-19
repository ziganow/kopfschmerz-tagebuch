# Configuration file for the Sphinx documentation builder.
# Supports bilingual builds via environment variable DOC_LANG=de|en.

import os

doc_lang = os.environ.get("DOC_LANG", "de").strip().lower()
if doc_lang not in ("de", "en"):
    doc_lang = "de"

project = "Kopfschmerztagebuch" if doc_lang == "de" else "Headache Diary (Kopfschmerztagebuch)"
author = "Alexey Ziganow"
copyright = "2026, Alexey Ziganow"
release = "1.2"

language = doc_lang

extensions = [
    "myst_parser",
    "sphinxcontrib.mermaid",
    "sphinx_copybutton",
    "sphinx_design",
]

myst_enable_extensions = [
    "colon_fence",
    "deflist",
    "fieldlist",
    "attrs_inline",
    "attrs_block",
    "tasklist",
    "smartquotes",
]
myst_heading_anchors = 3

# Allow ```mermaid fenced code blocks seamlessly inside MyST Markdown
myst_fence_as_directive = ["mermaid"]

templates_path = ["_templates"]
exclude_patterns = ["_build", "Thumbs.db", ".DS_Store", ".sphinx-handoff.md"]

html_theme = "furo"
html_title = (
    "Kopfschmerztagebuch — Handbuch"
    if doc_lang == "de"
    else "Headache Diary — User Guide"
)
html_static_path = ["_static"]
html_css_files = ["custom.css"]
html_logo = "_static/app-icon.png"
html_favicon = "_static/app-icon.png"

other_lang_href = "../en/index.html" if doc_lang == "de" else "../de/index.html"
other_lang_label = (
    "🌐 Switch to English Documentation"
    if doc_lang == "de"
    else "🌐 Zur deutschen Dokumentation wechseln"
)

html_theme_options = {
    "sidebar_hide_name": False,
    "navigation_with_keys": True,
    "top_of_page_buttons": ["view"],
    "source_repository": "https://github.com/ziganow/kopfschmerz-tagebuch/",
    "source_branch": "main",
    "source_directory": f"docs/{doc_lang}/",
    "announcement": (
        f'<a href="{other_lang_href}" style="color:inherit;text-decoration:underline;font-weight:600;">'
        f"{other_lang_label}</a>"
    ),
    "light_css_variables": {
        "color-brand-primary": "#0284c7",
        "color-brand-content": "#0369a1",
        "color-admonition-background": "#f0f9ff",
    },
    "dark_css_variables": {
        "color-brand-primary": "#38bdf8",
        "color-brand-content": "#7dd3fc",
        "color-admonition-background": "#0c1929",
    },
}

mermaid_version = "11.4.1"
mermaid_init_js = """
mermaid.initialize({
  startOnLoad: true,
  theme: document.body.dataset.theme === 'dark' ? 'dark' : 'neutral',
  securityLevel: 'loose'
});
"""
