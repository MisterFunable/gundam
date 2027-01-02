PORT ?= 8765
HOST ?= 127.0.0.1
PYTHON ?= python3
NODE ?= node
ICON_DIR := assets/icons
MANUAL_IMG_DIR := assets/images/metal-build
THUMB_DIR := $(MANUAL_IMG_DIR)/thumbs
ALT_IMG_DIR := assets/images/alternatives
ALT_THUMB_DIR := $(ALT_IMG_DIR)/thumbs
LARGE_DIR := $(MANUAL_IMG_DIR)/large
THUMB_WIDTH ?= 600
LARGE_WIDTH ?= 1400
THUMB_QUALITY ?= 80

.DEFAULT_GOAL := help

.PHONY: help serve open icons thumbs thumbs-manuals thumbs-alt pages stages check clean-icons clean-thumbs

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

serve: ## Serve the site locally (PORT=8765 HOST=127.0.0.1)
	@echo "Serving http://$(HOST):$(PORT)  (Ctrl+C to stop)"
	@# The stock server queues 5 connections and drops scripts on image-heavy pages.
	@$(PYTHON) -c "import http.server as h; S = h.ThreadingHTTPServer; S.request_queue_size = 128; S(('$(HOST)', $(PORT)), h.SimpleHTTPRequestHandler).serve_forever()"

open: ## Open the served site in the default browser
	@open "http://$(HOST):$(PORT)" 2>/dev/null || xdg-open "http://$(HOST):$(PORT)" 2>/dev/null || true

icons: ## Regenerate the icons from the mascot artwork (FONT=heading font file for the link preview)
	$(PYTHON) $(ICON_DIR)/build-icons.py $(if $(FONT),--font "$(FONT)")

thumbs: thumbs-manuals large-manuals thumbs-alt ## Generate all WebP images (cards + zoom)

large-manuals: ## Generate the WebP images the zoom view loads (needs cwebp + sips)
	@mkdir -p "$(LARGE_DIR)"
	@for f in $(MANUAL_IMG_DIR)/*.png; do \
		base=$$(basename "$$f" .png); \
		w=$$(sips -g pixelWidth "$$f" | awk '/pixelWidth/{print $$2}'); \
		[ "$$w" -gt $(LARGE_WIDTH) ] && w=$(LARGE_WIDTH); \
		cwebp -quiet -resize $$w 0 -q $(THUMB_QUALITY) "$$f" -o "$(LARGE_DIR)/$$base.webp" \
			&& echo "  ok   $$base.webp" || echo "  FAIL $$base"; \
	done

thumbs-manuals: ## Generate WebP card thumbnails from the full-res manual images (.png + .jpg) (needs cwebp)
	@mkdir -p $(THUMB_DIR)
	@for f in $(MANUAL_IMG_DIR)/*.png $(MANUAL_IMG_DIR)/*.jpg; do \
		[ -e "$$f" ] || continue; \
		base=$$(basename "$$f"); base=$${base%.*}; \
		cwebp -quiet -resize $(THUMB_WIDTH) 0 -q $(THUMB_QUALITY) "$$f" -o "$(THUMB_DIR)/$$base.webp" \
			&& echo "  ok   $$base.webp" || echo "  FAIL $$base"; \
	done

thumbs-alt: ## Generate WebP card thumbnails from the alternatives images (.png + .jpg, needs cwebp)
	@mkdir -p $(ALT_THUMB_DIR)
	@for f in $(ALT_IMG_DIR)/*.png $(ALT_IMG_DIR)/*.jpg $(ALT_IMG_DIR)/*.jpeg; do \
		[ -e "$$f" ] || continue; \
		base=$$(basename "$$f"); base=$${base%.*}; \
		cwebp -quiet -resize $(THUMB_WIDTH) 0 -q $(THUMB_QUALITY) "$$f" -o "$(ALT_THUMB_DIR)/$$base.webp" \
			&& echo "  ok   $$base.webp" || echo "  FAIL $$base"; \
	done

pages: ## Regenerate the catalogs, releases, insights, history, Revealed Chronicle and sitemap (needs node)
	@$(NODE) tools/build-pages.mjs

stages: ## Build the standalone Stages site in .build/stages
	@$(NODE) tools/build-stages.mjs

.PHONY: check-sources
check-sources: ## Check the collector source index without rebuilding the site
	@$(NODE) tools/check-sources.mjs

check: check-sources ## Verify SEO/deploy files are present and the generated pages match the data
	@$(NODE) tools/check-stage.mjs
	@$(NODE) tools/check-catalog.mjs
	@$(NODE) tools/check-data.js
	@$(NODE) tools/check-insights.js
	@$(NODE) tools/check-history.mjs
	@missing=0; \
	for f in index.html 404.html metal-build/index.html compare/index.html js/compare.js mb-alternatives/index.html insights/index.html history/index.html revealed-chronicle/index.html \
		stage/index.html stage/stage.css stage/curtain.svg stage/stage.mjs stage/reader.mjs \
		stage/clips.mjs stage/productions.mjs stage/subtitles.mjs \
		robots.txt sitemap.xml site.webmanifest .nojekyll CNAME \
		googleedcbbf006d565b85.html \
		js/boot.js js/render.js js/rates-fallback.js js/chronicle-subtitles.js assets/images/home/proud-defender.jpg \
		$(ICON_DIR)/mascot.png $(ICON_DIR)/favicon-32.png $(ICON_DIR)/favicon-48.png $(ICON_DIR)/logo.svg $(ICON_DIR)/mascot.webp \
		$(ICON_DIR)/og-image.png $(ICON_DIR)/apple-touch-icon.png; do \
		if [ -e "$$f" ]; then echo "  ok   $$f"; else echo "  MISS $$f"; missing=1; fi; \
	done; \
	[ $$missing -eq 0 ] || { echo "Files are missing."; exit 1; }
	@$(NODE) tools/build-pages.mjs --check

clean-icons: ## Remove generated PNG icons (keeps the artwork)
	cd $(ICON_DIR) && rm -f favicon-*.png icon-*.png apple-touch-icon.png mascot.webp

clean-thumbs: ## Remove generated WebP thumbnails (keeps the full-res originals)
	rm -rf $(THUMB_DIR) $(ALT_THUMB_DIR)
