# corvis-site

Public pages hosted at [austinwagner.org](https://austinwagner.org). Public domain; data is from public government sources.

## Choose

`gh issue list -l plan` shows the open Issue with the plan and the next step.

| Page | Description |
|---|---|
| [SCULC 2026](sculc2026/) | Quantifying Mutual Intelligibility Using Language Models |
| [Kazakh Formality Presentation](presentation/) | LSCI 169 coursework: Formality and Honorifics in Kazakh |
| [ICS 5 Field Trips](ics5/) | UC Irvine ICS 5 sustainability field trip information |
| [Rabbit](rabbit/) | ASCII scene. Edit [settings](rabbit/config.json) and rebuild with `make pages`. |

## Work

Use Node 24, npm, rsync and Make. Reuse the shared 1200 px theme (`data-theme="inverted"` reverses the gradient and lightens the bird; keep text in panels):

```html
<!doctype html><html lang="en" data-theme="light">
<meta charset="utf-8"><meta name="viewport" content="width=1200"><title>Field notes</title>
<link rel="stylesheet" href="https://austinwagner.org/assets/site.css?v=5ee4858d">
<body><main class="page"><header class="header"><img class="hero-bird" src="https://austinwagner.org/assets/hero.webp" alt=""><h1>Field notes</h1></header>
<div class="container"><nav class="tabs"><a class="tab" aria-current="page" href="/">Notes</a></nav>
<section class="panel"><a class="chip" href="/">Home</a></section></div></main></body></html>
```

Add new public directories to the `pages` target in [Makefile](Makefile). When editing theme CSS, update `?v=` hashes with the first eight SHA-256 hex digits of each file (imports first, then `site.css` links here and in HTML).

Preview locally:

```sh
make pages
(cd rabbit && npx playwright install chromium)
make lint test
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

## Count a result

1. Run `make check` (builds `_site`, lints HTML/CSS/links and runs Chromium tests).
2. Open a draft pull request and call an independent reader with the [reader](.github/ISSUE_TEMPLATE/reader.md) Issue form.
3. Merging into `main` publishes at once (GitHub Actions builds, tests and deploys the staged site). Work is finished when temporary attempt files are gone.

## Never

- Put machine names, host paths, credentials, accounts or private pages/figures in this repository.
- Publish or change public pages without explicit approval.
