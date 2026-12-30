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

## License

Public domain. Data is from public government sources.
