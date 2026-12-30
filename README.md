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

## Project Structure

```
Dashboards/
├── index.html                  # Main landing page
├── pyproject.toml              # uv dependencies
│
├── doc-search/                 # California public-records search tool
│   └── index.html              # Search interface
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
    └── check.yml               # Lint and test on push / PR
```

## Setup

```bash
make check
```

### Rabbit (TypeScript/Node.js)

```bash
cd rabbit
npm install
npm run build
```

## Usage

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
- **Playwright** for browser tests
- **GitHub Actions** for linting and tests
- **GitHub Pages** for static site hosting

## License

Public domain. Data is from public government sources.
