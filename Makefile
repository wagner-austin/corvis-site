# Recipes run under sh: one plain command per line, make's own $(VAR) for
# substitution, and a script by path for anything with logic. `-eu -c` makes
# a failing command fail its line.
SHELL := /bin/sh
.SHELLFLAGS := -eu -c

.PHONY: pages lint test check

pages:
	npm --prefix rabbit ci
	npm --prefix rabbit run bundle
	rm -rf _site
	mkdir _site
	rsync -rR CNAME *.html *.txt sitemap.xml assets/*.css assets/hero.webp \
		doc-search flock-investigation ics5 presentation preview sculc2026 tankpit \
		rabbit/*.html rabbit/config.json rabbit/audio rabbit/bundle rabbit/dist/sprites _site/

lint:
	npm --prefix rabbit run lint
	npm --prefix rabbit run lint:css
	npm --prefix rabbit run lint:html
	npm --prefix rabbit run lint:links

test:
	npm --prefix rabbit run test:coverage
	npm --prefix rabbit run test:pages

check: pages lint test
	@echo "=== ALL CHECKS PASSED ==="
