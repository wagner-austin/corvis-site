# Dashboards

Public dashboard collection hosted at [austinwagner.org](https://austinwagner.org).

## Active Dashboards

| Dashboard | Description | Updates |
|-----------|-------------|---------|
| [Document Search](doc-search/) | California public-records document search tool | Manual |
| [SCULC 2026](sculc2026/) | Conference presentation: Quantifying Mutual Intelligibility Using Language Models | Manual |
| [Kazakh Formality Presentation](presentation/) | LSCI 169 coursework: Formality and Honorifics in Kazakh | Manual |
| [ICS 5 Field Trips](ics5/) | UC Irvine ICS 5 sustainability field trip information | Manual |
| [Rabbit](rabbit/) | ASCII art animation engine with interactive bunny character | Manual |

## Reuse the theme
Link the stylesheet once, including on subdomains. Set `data-theme="inverted"` to reverse the gradient and lighten the bird. Keep text in panels.
```html
<!doctype html><html lang="en" data-theme="light">
<meta charset="utf-8"><meta name="viewport" content="width=1200"><title>Field notes</title>
<link rel="stylesheet" href="https://austinwagner.org/assets/site.css?v=5ee4858d">
<body><main class="page"><header class="header"><img class="hero-bird" src="https://austinwagner.org/assets/hero.webp" alt=""><h1>Field notes</h1></header>
<div class="container"><nav class="tabs"><a class="tab" aria-current="page" href="/">Notes</a></nav>
<section class="panel"><a class="chip" href="/">Home</a></section></div></main></body></html>
```

## Build and preview

Use Node 24, npm, rsync, Make and Python 3.12 with uv. From a clean checkout run

```sh
make pages
(cd rabbit && npx playwright install chromium && npm run test:pages)
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

Open [the local site](http://127.0.0.1:8000/). The build expects a fresh `_site` directory.
Run `make check` for the site tests. See [Rabbit](rabbit/README.md) for sprite generation and engine development.

## Publishing

GitHub Actions compiles the checked-in TypeScript sprites and bundles the engine.
It tests the staged site in Chromium before deploying from `main`. The browser loads
`rabbit/dist/sprites/` and `rabbit/bundle/` directly from the artifact. Both directories are ignored by Git.
Include new public directories in the `pages` target.
When editing theme CSS, refresh the `?v=` values with the first eight SHA-256 digits of each file. Update imports first, then the site.css links here and in HTML.

## License

Public domain. Data is from public government sources.
