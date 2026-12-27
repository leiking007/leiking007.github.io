# next

A clean, fast, and customizable Hugo theme reorganized from [Hugo NexT](https://github.com/hugo-next/hugo-theme-next). It uses the Gemini layout and supports Simplified Chinese and English.

## Features

- Gemini layout and responsive design
- Posts, categories, tags, archives, links, and about pages
- Local search, syntax highlighting, Mermaid, math formulas, image viewer, and built-in shortcodes
- Light / dark mode, reading progress, and back-to-top
- Customizable sidebar, footer, and stylesheet
- Bilingual Chinese / English example site

## Requirements

- Hugo Extended ≥ 0.158.0 (verified with 0.160.1)

## Preview the example site

From the site root:

```bash
hugo server --source themes/next/exampleSite --themesDir ../.. --port 1414 --panicOnWarning
```

Or from `themes/next/exampleSite`:

```bash
./startup.sh
```

## Use the theme

1. Put the theme in your site's `themes/next/` directory.
2. Set the theme in your site configuration:

```yaml
theme: next
```

3. Organize your configuration and content like `exampleSite`:

```text
exampleSite/
├── hugo.yaml            # Base configuration, parameters, menus, and languages
├── content/
│   ├── zh-cn/           # Simplified Chinese content
│   └── en-us/           # English content
├── data/flinks/         # Per-language friend links
├── layouts/_partials/   # Custom sidebar and footer
├── static/              # Custom CSS, images, music, etc.
└── startup.sh
```

4. Build in strict mode:

```bash
hugo --panicOnWarning --printPathWarnings
```

## Configuration

- `hugo.yaml`: site URL, title, theme name, pagination, Markdown, outputs, theme parameters, menus, languages, and parameter overrides in a single file.
- `data/flinks/{zh-cn,en-us}.yaml`: friend links for each language.

## License

Based on [hugo-next/hugo-theme-next](https://github.com/hugo-next/hugo-theme-next), licensed under the MIT License. See `LICENSE`.
