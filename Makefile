SHELL := /bin/sh
.SHELLFLAGS := -eu -c

.PHONY: pages lint test check

pages:
	npm --prefix rabbit ci
	npm --prefix rabbit run bundle
	rm -rf _site
	mkdir _site
	rsync -rR \
		--include='preview/index.html' \
		--include='preview/a-board-that-refuses/***' \
		--include='preview/a-page-inside-a-proxy/***' \
		--include='preview/architecture-as-code/***' \
		--exclude='preview/*/index.html' \
		CNAME *.html *.txt sitemap.xml assets/*.css assets/hero.webp \
		flock-investigation ics5 presentation preview sculc2026 \
		rabbit/*.html rabbit/audio rabbit/bundle rabbit/dist/sprites _site/
	hugo --noBuildLock -d _site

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
