# Dashboards

Public dashboard collection hosted at [austinwagner.org](https://austinwagner.org).

## Start here

The two dashboards that show what this repo actually does:

1. [`ivy/de-escalation/`](ivy/de-escalation/) — Primary-source research synthesis. Design pattern for AI-readable research corpora with citation traceability.
2. [`asuci/`](asuci/) — Daily GitHub Actions cron pulling UC Irvine student-government voting records.

The rest is smaller: a game (`rabbit/`) and coursework (`ics5/`, `presentation/`, `sculc2026/`).

## Active Dashboards

| Dashboard | Description | Updates |
|-----------|-------------|---------|
| [ASUCI Senate](asuci/) | UC Irvine student government voting records and senator info | Daily via GitHub Actions |
| [Document Search](doc-search/) | California public-records document search tool | Manual |
| [Metabolomics](metabolomics/) | Interactive visualization of plant metabolomics data with filtering and analysis | Manual |
| [Nursing Research Corpus](ivy/) | Primary-source research synthesis on structured de-escalation & restraint reduction in adult inpatient psychiatric care | Manual |
| [SCULC 2026](sculc2026/) | Conference presentation: Quantifying Mutual Intelligibility Using Language Models | Manual |
| [Kazakh Formality Presentation](presentation/) | LSCI 169 coursework: Formality and Honorifics in Kazakh | Manual |
| [ICS 5 Field Trips](ics5/) | UC Irvine ICS 5 sustainability field trip information | Manual |
| [Rabbit](rabbit/) | ASCII art animation engine with interactive bunny character | Manual |

## Project Structure

```
Dashboards/
├── index.html                  # Main landing page
├── pyproject.toml              # uv dependencies
├── generate_all.py             # Run all generators
│
├── asuci/                      # ASUCI Senate dashboard
│   ├── generate.py             # Daily HTTP scraper
│   └── index.html              # Generated dashboard
│
├── metabolomics/               # Deploy artifact only — source is a separate repo
│   └── index.html              # Interactive dashboard (D3.js + DataTables)
│                               # built in ~/PROJECTS/metabolomics-dashboard
│
├── doc-search/                 # California public-records search tool
│   └── index.html              # Search interface
│
├── ivy/                        # Nursing research corpus (primary-source synthesis)
│   ├── index.html              # Landing page
│   └── de-escalation/          # Structured de-escalation & restraint-reduction research
│       ├── index.html          # 21-section synthesis
│       └── de-escalation.md    # Downloadable Markdown for AI ingest
│
├── sculc2026/                  # SCULC 2026 conference presentation
│   └── index.html              # Quantifying Mutual Intelligibility Using Language Models
│
├── presentation/               # LSCI 169 coursework
│   └── index.html              # Formality and Honorifics in Kazakh
│
├── rabbit/                     # ASCII animation engine
│   ├── src/                    # TypeScript source
│   ├── tools/                  # GIF to ASCII converter
│   └── index.html              # Interactive animation
│
├── ics5/                       # ICS 5 field trip dashboard
│   └── index.html              # Field trip options
│
└── .github/workflows/          # GitHub Actions
    ├── check.yml               # Lint and test on push / PR
    └── update-dashboard.yml    # Daily ASUCI update
```

## Setup

### Using uv (Recommended)

```bash
uv sync

uv run python -m playwright install chromium
```

### Manual Installation

```bash
pip install requests beautifulsoup4 jinja2 pillow
```

### Rabbit (TypeScript/Node.js)

```bash
cd rabbit
npm install
npm run build
```

## Usage

### ASUCI Senate

```bash
# Full scrape with Playwright
python asuci/generate.py

# Quick refresh (Google Sheets only)
python asuci/generate.py --quick
```

### Metabolomics

Source lives in its own repo (`wagner-austin/metabolomics-dashboard`), checked out
at `~/PROJECTS/metabolomics-dashboard`. Build there, then copy the artifact here —
`metabolomics/index.html` in this repo is what GitHub Pages serves, so the copy
step is the deploy.

```bash
cd ~/PROJECTS/metabolomics-dashboard
make build            # uv run python generate.py
cp index.html ~/PROJECTS/Dashboards/metabolomics/index.html
# then commit metabolomics/index.html here
```

### Rabbit

```bash
cd rabbit

# Development
npm run dev

# Build
npm run build

# Run tests
npm test

# Generate sprites from GIFs
python scripts/generate_sprites.py
```

### Generate All Dashboards

```bash
python generate_all.py
```

## Development

### Linting and Testing

```bash
# In rabbit directory
make check    # Run all linters and tests
make test     # Vitest + pytest with coverage
make build    # Generate sprites and compile
```

### Local Preview

```bash
python -m http.server 8000
# Visit http://localhost:8000
```

## Technologies

- **Python 3.11+** with uv for dependency management
- **TypeScript/Node.js** for Rabbit animation engine
- **Playwright** for web scraping
- **D3.js** and **DataTables** for interactive visualizations
- **GitHub Actions** for automated updates
- **GitHub Pages** for static site hosting

## License

Public domain. Data is from public government sources.
