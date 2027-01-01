SHELL := /bin/sh
.SHELLFLAGS := -eu -c

.PHONY: lint test check build clean dev

lint:
	npm ci
	npm run bundle
	npm run lint

test:
	npm run test:coverage

check: lint test
	@echo "=== ALL CHECKS PASSED ==="

build:
	npm run bundle

clean:
	rm -rf dist bundle node_modules

dev:
	npm run bundle
	@echo "Starting server at http://localhost:5173"
	python3 -m http.server 5173 --bind 0.0.0.0
