# Recipes run under sh: one plain command per line, make's own $(VAR) for
# substitution, and a script by path for anything with logic. `-eu -c` makes
# a failing command fail its line.
SHELL := /bin/sh
.SHELLFLAGS := -eu -c

.PHONY: lint format test check

lint:
	uv sync --locked
	uv run --no-sync python -m scripts.guard
	uv run --no-sync ruff check scripts tests
	uv run --no-sync ruff format --check scripts tests
	uv run --no-sync mypy

format:
	uv sync --locked
	uv run --no-sync ruff check scripts tests --fix
	uv run --no-sync ruff format scripts tests

test:
	uv sync --locked
	uv run --no-sync python -m playwright install chromium
	uv run --no-sync pytest --cov --cov-branch --cov-report=term-missing

check: lint test
	@echo "=== ALL CHECKS PASSED ==="
