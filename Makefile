PORT ?= 8765
HOST ?= 127.0.0.1
PYTHON ?= python3
ICON_DIR := assets/icons
MANUAL_IMG_DIR := assets/images/metal-build
THUMB_DIR := $(MANUAL_IMG_DIR)/thumbs
ALT_IMG_DIR := assets/images/alternatives
ALT_THUMB_DIR := $(ALT_IMG_DIR)/thumbs
THUMB_WIDTH ?= 600
THUMB_QUALITY ?= 80

.DEFAULT_GOAL := help

.PHONY: help serve open icons thumbs thumbs-manuals thumbs-alt check clean-icons clean-thumbs

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

serve: ## Serve the site locally (PORT=8765 HOST=127.0.0.1)
	@echo "Serving http://$(HOST):$(PORT)  (Ctrl+C to stop)"
	@$(PYTHON) -m http.server $(PORT) --bind $(HOST)

open: ## Open the served site in the default browser
	@open "http://$(HOST):$(PORT)" 2>/dev/null || xdg-open "http://$(HOST):$(PORT)" 2>/dev/null || true

icons: ## Regenerate PNG icons and OG image from the source SVGs
	cairosvg $(ICON_DIR)/favicon.svg -o $(ICON_DIR)/favicon-16.png -W 16 -H 16
	cairosvg $(ICON_DIR)/favicon.svg -o $(ICON_DIR)/favicon-32.png -W 32 -H 32
	cairosvg $(ICON_DIR)/favicon.svg -o $(ICON_DIR)/apple-touch-icon.png -W 180 -H 180
	cairosvg $(ICON_DIR)/favicon.svg -o $(ICON_DIR)/icon-192.png -W 192 -H 192
	cairosvg $(ICON_DIR)/favicon.svg -o $(ICON_DIR)/icon-512.png -W 512 -H 512
	cairosvg $(ICON_DIR)/og-image.svg -o $(ICON_DIR)/og-image.png -W 1200 -H 630

thumbs: thumbs-manuals thumbs-alt ## Generate all WebP card thumbnails (manuals + alternatives)

thumbs-manuals: ## Generate WebP card thumbnails from the full-res manual PNGs (needs cwebp)
	@mkdir -p $(THUMB_DIR)
	@for f in $(MANUAL_IMG_DIR)/*.png; do \
		base=$$(basename "$$f" .png); \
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

check: ## Verify SEO/deploy files are present
	@for f in index.html robots.txt sitemap.xml site.webmanifest .nojekyll CNAME \
		$(ICON_DIR)/favicon.svg $(ICON_DIR)/og-image.png $(ICON_DIR)/apple-touch-icon.png; do \
		if [ -e "$$f" ]; then echo "  ok   $$f"; else echo "  MISS $$f"; fi; \
	done

clean-icons: ## Remove generated PNG icons (keeps the source SVGs)
	rm -f $(ICON_DIR)/*.png

clean-thumbs: ## Remove generated WebP thumbnails (keeps the full-res originals)
	rm -rf $(THUMB_DIR) $(ALT_THUMB_DIR)
