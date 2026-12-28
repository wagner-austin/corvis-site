# Recipes run under sh: one plain command per line, make's own $(VAR) for
# substitution, and a script by path for anything with logic. `-eu -c` makes
# a failing command fail its line.
SHELL := /bin/sh
.SHELLFLAGS := -eu -c

.PHONY: lint format test check generate provenance

lint:
	uv sync --locked
	uv run --no-sync python -m scripts.guard
	uv run --no-sync ruff check asuci shared scripts tests
	uv run --no-sync ruff format --check asuci shared scripts tests
	uv run --no-sync mypy

format:
	uv sync --locked
	uv run --no-sync ruff check asuci shared scripts tests --fix
	uv run --no-sync ruff format asuci shared scripts tests

test:
	uv sync --locked
	uv run --no-sync python -m playwright install chromium
	uv run --no-sync pytest --cov --cov-branch --cov-report=term-missing

# Every article under preview/ must bind its figures to the wiki sections they
# came from. Needs the deliverable-write validator and the wikis it reads
# checked out beside this repository: ~/PROJECTS on a workstation, the stage
# root on the fleet, where API tools/fleet/fleet.json declares them as the
# Dashboards project's companions. GitHub Actions has neither, so it never
# runs there.
provenance:
	uv sync --locked
	uv run --no-sync python -m scripts.provenance_gate

# The banner is the last line a passing check prints, and the only one the
# fleet verdict (API tools/fleet/src/fleet/core/verdict.py) reads as a pass.
check: lint test provenance
	@echo "=== ALL CHECKS PASSED ==="

generate:
	uv sync --locked --no-dev
	uv run --no-sync python generate_all.py
