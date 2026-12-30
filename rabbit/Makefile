# Recipes run under sh: `-eu -c` makes a failing command fail its line, and
# PYTHON is the system interpreter every Linux host names python3.
SHELL := /bin/sh
.SHELLFLAGS := -eu -c
PYTHON := python3

.PHONY: lint format test check build clean dev

lint:
	npm ci
	npm run bundle
	uv sync --locked
	uv run --no-sync python -m scripts.guard
	uv run --no-sync ruff check scripts tests tools
	uv run --no-sync ruff format --check scripts tests tools
	uv run --no-sync mypy scripts tests tools
	npm run lint

format:
	uv sync --locked
	uv run --no-sync ruff check scripts tests tools --fix
	uv run --no-sync ruff format scripts tests tools

test:
	uv sync --locked
	uv run --no-sync pytest -n auto -v --cov-branch --cov-report=term-missing --cov=scripts --cov=tools
	npm run test:coverage

# The banner is the last line a passing check prints, and the only one the
# fleet verdict (API tools/fleet/src/fleet/core/verdict.py) reads as a pass.
check: lint test
	@echo "=== ALL CHECKS PASSED ==="

build:
	uv sync --locked
	uv run --no-sync python -m scripts.generate_sprites
	npm run bundle

clean:
	$(PYTHON) -c "import shutil; [shutil.rmtree(p, ignore_errors=True) for p in ('dist', 'bundle', 'node_modules', '.venv')]"
	$(PYTHON) -c "import pathlib; pathlib.Path('.coverage').unlink(missing_ok=True)"

# A server already on 5173 makes http.server refuse the port by name; this
# target no longer stops whatever process holds it.
dev:
	npm run bundle
	@echo "Starting server at http://localhost:5173"
	$(PYTHON) -m http.server 5173 --bind 0.0.0.0
