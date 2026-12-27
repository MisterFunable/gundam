(function () {
  var manuals = window.MANUALS || [];
  var manualSources = window.MANUAL_SOURCES || [];
  var alternatives = window.ALTERNATIVES || [];
  var altCategories = window.ALT_CATEGORIES || [{ key: "All", label: "All" }];
  var manualAltLinks = window.MANUAL_ALT_LINKS || {};
  var altByName = alternatives.reduce(function (acc, a) { acc[a.name] = a; return acc; }, {});

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Search text: no case, accents or punctuation, so "kampfer", "hi nu" and
  // "x1" find "Kämpfer", "Hi-ν" and "X-1".
  function normalize(str) {
    return String(str == null ? "" : str).toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/ν/g, "nu");
  }
  // Every word typed has to start a word of the text, in any order. The text is
  // read twice, with punctuation removed ("x1") and as a space ("x 1").
  function matches(text, query) {
    var punctuation = /[^\p{L}\p{N}\s]+/gu;
    var plain = normalize(text);
    var hay = " " + (plain.replace(punctuation, "") + " " + plain.replace(punctuation, " ")).replace(/\s+/g, " ");
    return normalize(query).replace(punctuation, "").split(/\s+/).filter(Boolean)
      .every(function (word) { return hay.indexOf(" " + word) !== -1; });
  }

  function setFilter(container, key) {
    container.querySelectorAll(".chip").forEach(function (c) {
      var on = c.getAttribute("data-filter") === key;
      c.classList.toggle("is-active", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function tagClass(prefix, val) {
    return prefix + "-" + String(val).replace(/[^A-Za-z0-9]/g, "-");
  }

  function isExternal(href) {
    return /^https?:\/\//i.test(href);
  }

  function thumbUrl(image) {
    return image.replace(/\/([^/]+)\.(png|jpe?g)$/i, "/thumbs/$1.webp");
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function releaseLabel(release) {
    var parts = String(release || "").split("-");
    if (parts.length < 2) return "";
    var month = MONTHS[parseInt(parts[1], 10) - 1];
    if (!month) return "";
    return parts.length > 2 ? month + " " + parseInt(parts[2], 10) + ", " + parts[0] : month + " " + parts[0];
  }

  var VENDOR_ICONS = {
    aliexpress:
      '<svg class="vendor-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<rect x="2" y="4" width="20" height="16" rx="4" fill="#FF4747"/>' +
        '<path d="M8.4 15.5l2.7-7h1.9l2.6 7h-1.7l-.55-1.6h-2.75l-.55 1.6H8.4zm2.55-2.95h1.95l-.98-2.9-.97 2.9z" fill="#fff"/>' +
      '</svg>',
    amazon:
      '<svg class="vendor-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<rect x="2" y="4" width="20" height="16" rx="4" fill="#131A22"/>' +
        '<path d="M6.5 14.5c2.6 1.6 6 2 9.5.6" stroke="#FF9900" stroke-width="1.6" stroke-linecap="round" fill="none"/>' +
        '<path d="M15.8 14.4l1.6.9-.4-1.8" stroke="#FF9900" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
        '<circle cx="12" cy="9.6" r="2" stroke="#fff" stroke-width="1.4" fill="none"/>' +
        '<path d="M13.4 11l1.1 1.1" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>' +
      '</svg>',
    generic:
      '<svg class="vendor-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M6 6L4 3H2"/>' +
      '</svg>'
  };

  function vendorFromUrl(url) {
    var u = String(url || "").toLowerCase();
    if (u.indexOf("aliexpress") !== -1) return "aliexpress";
    if (u.indexOf("amazon.") !== -1 || u.indexOf("amzn.") !== -1) return "amazon";
    return "generic";
  }

  function vendorLabel(key) {
    if (key === "aliexpress") return "AliExpress";
    if (key === "amazon") return "Amazon";
    return "Open link";
  }

  // ---------- FOCUS TRAP ----------
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function getFocusable(container) {
    return Array.prototype.slice.call(container.querySelectorAll(FOCUSABLE))
      .filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
  }
  function trapFocus(container, event) {
    var focusables = getFocusable(container);
    if (!focusables.length) { event.preventDefault(); return; }
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      last.focus(); event.preventDefault();
    } else if (!event.shiftKey && document.activeElement === last) {
      first.focus(); event.preventDefault();
    }
  }

  // ---------- TABS (ARIA) ----------
  var tabButtons = document.querySelectorAll("[data-tab]");
  var panels = document.querySelectorAll(".tab-panel");
  var currentTab = null;

  // Sub-tabs live inside the Metal Build panel (Manuals / Alternatives).
  var subTabButtons = document.querySelectorAll('.subtabs [data-subtab]');
  var subPanels = document.querySelectorAll(".subpanel");
  var currentSubTab = "manuals";
  var manualsState = { filter: "All", query: "" };

  function subPanelActive() {
    var panel = document.querySelector('[data-panel="' + currentTab + '"]');
    return panel && panel.querySelector(".subpanel");
  }

  // The manuals search lives in the address, so a filtered list can be shared.
  function syncHash() {
    if (!history || !history.replaceState) return;
    var hash = subPanelActive() ? currentSubTab : currentTab;
    var params = new URLSearchParams();
    if (hash === "manuals") {
      if (manualsState.filter !== "All") params.set("series", manualsState.filter);
      if (manualsState.query) params.set("q", manualsState.query);
    }
    var query = params.toString();
    history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + "#" + hash);
  }

  function activateSubTab(name, opts) {
    opts = opts || {};
    if (!name) return;
    currentSubTab = name;
    subTabButtons.forEach(function (b) {
      var isMatch = b.getAttribute("data-subtab") === name;
      b.classList.toggle("is-active", isMatch);
      b.setAttribute("aria-selected", isMatch ? "true" : "false");
      b.tabIndex = isMatch ? 0 : -1;
    });
    subPanels.forEach(function (p) {
      var isMatch = p.getAttribute("data-subpanel") === name;
      p.classList.toggle("is-active", isMatch);
      if (isMatch) { p.removeAttribute("hidden"); } else { p.setAttribute("hidden", ""); }
    });
    if (!opts.silent) syncHash();
    if (!opts.silent) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function activateTab(name, opts) {
    opts = opts || {};
    if (currentTab === name && !opts.force) {
      if (opts.subtab) activateSubTab(opts.subtab, opts);
      return;
    }
    tabButtons.forEach(function (b) {
      var isMatch = b.getAttribute("data-tab") === name;
      b.classList.toggle("is-active", isMatch);
      if (b.getAttribute("role") === "tab") {
        b.setAttribute("aria-selected", isMatch ? "true" : "false");
        b.tabIndex = isMatch ? 0 : -1;
      }
    });
    panels.forEach(function (p) {
      var isMatch = p.getAttribute("data-panel") === name;
      p.classList.toggle("is-active", isMatch);
      if (isMatch) { p.removeAttribute("hidden"); } else { p.setAttribute("hidden", ""); }
    });
    currentTab = name;
    if (opts.subtab) activateSubTab(opts.subtab, { silent: true });
    if (!opts.silent) syncHash();
    if (!opts.silent) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activateTab(btn.getAttribute("data-tab"), { subtab: btn.getAttribute("data-subtab") });
    });
  });

  var tablist = document.querySelector('.tabs[role="tablist"]');
  if (tablist) {
    tablist.addEventListener("keydown", function (e) {
      var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
      var idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
      else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) {
        e.preventDefault();
        next.focus();
        activateTab(next.getAttribute("data-tab"), { silent: true });
      }
    });
  }

  subTabButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activateSubTab(btn.getAttribute("data-subtab"));
    });
  });

  var subTablist = document.querySelector('.subtabs[role="tablist"]');
  if (subTablist) {
    subTablist.addEventListener("keydown", function (e) {
      var tabs = Array.prototype.slice.call(subTablist.querySelectorAll('[role="tab"]'));
      var idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
      else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) {
        e.preventDefault();
        next.focus();
        activateSubTab(next.getAttribute("data-subtab"));
      }
    });
  }

  function openFromHash() {
    var name = (location.hash || "").replace(/^#/, "");
    function has(attr) {
      return Array.prototype.some.call(document.querySelectorAll("[" + attr + "]"), function (el) {
        return el.getAttribute(attr) === name;
      });
    }
    if (name && has("data-subpanel")) activateTab("metal-build", { silent: true, force: true, subtab: name });
    else if (name && has("data-panel")) activateTab(name, { silent: true, force: true });
    else if (!currentTab) activateTab("home", { silent: true, force: true });
  }
  openFromHash();
  window.addEventListener("hashchange", openFromHash);

  // ---------- SOURCES ----------
  var sourcesList = document.getElementById("sources-list");
  if (sourcesList && manualSources.length) {
    sourcesList.innerHTML = manualSources.map(function (s) {
      return (
        '<li><a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<strong>' + escapeHtml(s.label) + '</strong></a>' +
        (s.note ? ' — <span>' + escapeHtml(s.note) + '</span>' : '') +
        '</li>'
      );
    }).join("");
  }

  // ---------- MANUALS ----------
  var manualsGrid = document.getElementById("manuals-grid");
  var manualsCount = document.getElementById("manuals-count");
  var manualsSearch = document.getElementById("manuals-search");
  var manualsFilters = document.getElementById("manuals-filters");

  function renderManuals() {
    if (!manualsGrid) return;
    var filtered = manuals.filter(function (m) {
      if (manualsState.filter !== "All" && m.series !== manualsState.filter) return false;
      return matches([m.name, m.series, m.type, releaseLabel(m.release)].join(" "), manualsState.query);
    });

    if (manualsCount) {
      manualsCount.textContent = filtered.length + " / " + manuals.length + " manuals";
    }

    if (!filtered.length) {
      manualsGrid.innerHTML = '<div class="no-results">No manuals match your search.</div>';
      return;
    }

    manualsGrid.innerHTML = filtered.map(function (m) {
      var mediaHtml = m.image
        ? '<button type="button" class="card-media" data-zoom="' + escapeHtml(m.image) + '" aria-label="Zoom image of ' + escapeHtml(m.name) + '"><img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(m.image)) + '" alt="" width="400" height="300"></button>'
        : '<div class="card-media no-image" aria-hidden="true">PDF</div>';

      var pdfLabel = isExternal(m.pdf) ? "View manual" : "Download PDF";
      var pdfIcon = isExternal(m.pdf)
        ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>'
        : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

      var alts = manualAltLinks[m.name];
      var altHtml = "";
      if (alts && alts.length) {
        altHtml = '<div class="alt-inline"><strong>Alternatives</strong>' +
          alts.map(function (a) {
            return '<a href="#alternatives" data-alt-jump="' + escapeHtml(a) + '">' + escapeHtml(a) + '</a>';
          }).join("") +
          '</div>';
      }

      var release = releaseLabel(m.release);
      var releaseHtml = release ? '<span class="tag tag-date">' + escapeHtml(release) + '</span>' : "";

      var productHtml = m.product
        ? '<a class="card-source" href="' + escapeHtml(m.product) + '" target="_blank" rel="noopener noreferrer">Tamashii product page</a>'
        : "";

      return (
        '<article class="card manual-card">' +
          mediaHtml +
          '<div class="card-body">' +
            '<div class="card-name">' + escapeHtml(m.name) + '</div>' +
            '<div class="card-meta">' +
              '<span class="tag ' + tagClass("series", m.series) + '">' + escapeHtml(m.series) + '</span>' +
              '<span class="tag ' + tagClass("type", m.type) + '">' + escapeHtml(m.type) + '</span>' +
              releaseHtml +
            '</div>' +
            altHtml +
            '<div class="card-actions">' +
              '<a class="link-btn primary" href="' + escapeHtml(m.pdf) + '" target="_blank" rel="noopener noreferrer">' +
                pdfIcon + '<span>' + pdfLabel + '</span>' +
              '</a>' +
            '</div>' +
            productHtml +
          '</div>' +
        '</article>'
      );
    }).join("");
  }

  if (manualsFilters) {
    var seriesKeys = ["All"];
    manuals.forEach(function (m) {
      if (seriesKeys.indexOf(m.series) === -1) seriesKeys.push(m.series);
    });
    manualsFilters.innerHTML = seriesKeys.map(function (k) {
      return '<button type="button" class="chip" data-filter="' + escapeHtml(k) + '">' + escapeHtml(k) + '</button>';
    }).join("");
    manualsFilters.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      manualsState.filter = btn.getAttribute("data-filter");
      setFilter(manualsFilters, manualsState.filter);
      renderManuals();
      syncHash();
    });
  }

  if (manualsSearch) {
    manualsSearch.addEventListener("input", function () {
      manualsState.query = manualsSearch.value.trim();
      renderManuals();
      syncHash();
    });
  }

  function showManuals(series, query) {
    var known = manuals.some(function (m) { return m.series === series; });
    manualsState.filter = known ? series : "All";
    manualsState.query = query || "";
    if (manualsSearch) manualsSearch.value = manualsState.query;
    if (manualsFilters) setFilter(manualsFilters, manualsState.filter);
    renderManuals();
  }

  var initialParams = new URLSearchParams(location.search);
  showManuals(initialParams.get("series"), initialParams.get("q"));

  // ---------- IMAGE ZOOM MODAL ----------
  var modal = document.getElementById("modal");
  var modalImg = document.getElementById("modal-img");
  var modalClose = document.getElementById("modal-close");
  var modalTrigger = null;

  function openZoom(src, alt, trigger) {
    if (!modal || !modalImg) return;
    modalImg.src = src;
    modalImg.alt = alt || "";
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    modalTrigger = trigger || document.activeElement;
    setTimeout(function () { if (modalClose) modalClose.focus(); }, 20);
  }
  function closeZoom() {
    if (!modal) return;
    modal.classList.remove("is-open");
    if (modalImg) { modalImg.src = ""; modalImg.alt = ""; }
    document.body.style.overflow = "";
    if (modalTrigger && typeof modalTrigger.focus === "function") modalTrigger.focus();
    modalTrigger = null;
  }

  document.addEventListener("click", function (e) {
    var zoomTrigger = e.target.closest("[data-zoom]");
    if (zoomTrigger) {
      var src = zoomTrigger.getAttribute("data-zoom");
      var label = zoomTrigger.getAttribute("aria-label") || "";
      openZoom(src, label.replace(/^Zoom image of\s*/i, ""), zoomTrigger);
    }
  });
  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target === modalClose) closeZoom();
    });
  }

  // ---------- ALTERNATIVES ----------
  var altGrid = document.getElementById("alt-grid");
  var altCount = document.getElementById("alt-count");
  var altSearch = document.getElementById("alt-search");
  var altFilters = document.getElementById("alt-filters");
  var altState = { filter: "All", query: "" };

  function renderAlternatives() {
    if (!altGrid) return;
    var filtered = alternatives.filter(function (a) {
      if (altState.filter !== "All" && a.category !== altState.filter) return false;
      return matches([a.name, a.category, a.vendor, a.notes].concat(a.fits, a.compatibleWith).join(" "), altState.query);
    });

    if (altCount) altCount.textContent = filtered.length + " / " + alternatives.length + " alternatives";

    if (!filtered.length) {
      altGrid.innerHTML = '<div class="no-results">Nothing matches. Try clearing filters.</div>';
      return;
    }

    altGrid.innerHTML = filtered.map(function (a) {
      var mediaHtml = a.image
        ? '<div class="card-media"><img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(a.image)) + '" alt="" width="400" height="300"></div>'
        : '<div class="card-media no-image" aria-hidden="true">' + escapeHtml(a.category || "ALT") + '</div>';

      var fitsHtml = (a.fits && a.fits.length)
        ? '<div class="fits">' + a.fits.map(function (f) { return '<span>' + escapeHtml(f) + '</span>'; }).join("") + '</div>'
        : "";

      var statusBadge = "";
      if (a.status === "Owned") statusBadge = '<span class="badge badge-owned">Owned</span>';
      else if (a.status === "Community-tested") statusBadge = '<span class="badge badge-tested">Tested</span>';

      var vk = vendorFromUrl(a.url);
      var label = vk === "generic" ? vendorLabel(vk) : "View on " + vendorLabel(vk);

      return (
        '<article class="card alt-card" data-alt-name="' + escapeHtml(a.name) + '" tabindex="0" role="button" aria-label="View details for ' + escapeHtml(a.name) + '">' +
          mediaHtml +
          '<div class="card-body">' +
            '<div class="card-name">' + escapeHtml(a.name) + '</div>' +
            '<div class="card-meta">' +
              '<span class="tag">' + escapeHtml(a.category) + '</span>' +
              (a.price ? '<span class="card-price">' + escapeHtml(a.price) + '</span>' : '') +
              statusBadge +
            '</div>' +
            (a.notes ? '<div class="card-notes">' + escapeHtml(a.notes) + '</div>' : '') +
            fitsHtml +
            '<div class="card-actions">' +
              '<a class="link-btn primary" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener noreferrer">' +
                VENDOR_ICONS[vk] +
                '<span>' + escapeHtml(label) + '</span>' +
              '</a>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join("");
  }

  if (altFilters) {
    altFilters.innerHTML = altCategories.filter(function (c) {
      return c.key === "All" || alternatives.some(function (a) { return a.category === c.key; });
    }).map(function (c) {
      return '<button type="button" class="chip" data-filter="' + escapeHtml(c.key) + '">' + escapeHtml(c.label) + '</button>';
    }).join("");
    altFilters.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      altState.filter = btn.getAttribute("data-filter");
      setFilter(altFilters, altState.filter);
      renderAlternatives();
    });
  }

  if (altSearch) {
    altSearch.addEventListener("input", function () {
      altState.query = altSearch.value.trim();
      renderAlternatives();
    });
  }

  function resetAlternatives() {
    altState.filter = "All";
    altState.query = "";
    if (altSearch) altSearch.value = "";
    if (altFilters) setFilter(altFilters, "All");
    renderAlternatives();
  }
  resetAlternatives();

  // ---------- DETAIL MODAL ----------
  var detail = document.getElementById("detail");
  var detailTitle = document.getElementById("detail-title");
  var detailBody = document.getElementById("detail-body");
  var detailCloseBtn = document.getElementById("detail-close");
  var detailTrigger = null;

  function renderDetail(alt) {
    detailTitle.textContent = alt.name;

    var galleryImages = [];
    if (alt.image) galleryImages.push(alt.image);
    if (alt.gallery && alt.gallery.length) {
      alt.gallery.forEach(function (g) {
        if (galleryImages.indexOf(g) === -1) galleryImages.push(g);
      });
    }

    var main = galleryImages.length
      ? '<div class="detail-gallery-main"><img id="detail-main-img" src="' + escapeHtml(thumbUrl(galleryImages[0])) + '" alt="' + escapeHtml(alt.name) + '"></div>'
      : '<div class="detail-gallery-main no-image">' + escapeHtml(alt.category || "No image") + '</div>';

    var thumbs = galleryImages.length > 1
      ? '<div class="detail-thumbs">' + galleryImages.map(function (src, i) {
          return '<button type="button" class="detail-thumb' + (i === 0 ? " is-active" : "") + '" data-thumb="' + escapeHtml(thumbUrl(src)) + '" aria-label="Show image ' + (i + 1) + '"><img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(src)) + '" alt=""></button>';
        }).join("") + '</div>'
      : "";

    var fitsHtml = (alt.fits && alt.fits.length)
      ? '<div class="detail-section"><h3>Fits</h3><div class="detail-chips">' +
          alt.fits.map(function (f) { return '<span class="tag">' + escapeHtml(f) + '</span>'; }).join("") +
        '</div></div>'
      : "";

    var compatHtml = "";
    if (alt.compatibleWith && alt.compatibleWith.length) {
      compatHtml = '<div class="detail-section"><h3>Compatible with</h3><div class="detail-chips">' +
        alt.compatibleWith.map(function (n) {
          return '<span class="tag link" data-manual-jump="' + escapeHtml(n) + '" role="link" tabindex="0">' + escapeHtml(n) + '</span>';
        }).join("") +
      '</div></div>';
    }

    var vk = vendorFromUrl(alt.url);
    var vendorText = alt.vendor ? alt.vendor : vendorLabel(vk);

    var actions = '<div class="detail-actions">';
    if (alt.url) {
      actions +=
        '<a class="link-btn primary" href="' + escapeHtml(alt.url) + '" target="_blank" rel="noopener noreferrer">' +
          VENDOR_ICONS[vk] +
          '<span>Buy on ' + escapeHtml(vendorText) + '</span>' +
        '</a>';
    }
    if (alt.sourceUrl) {
      actions +=
        '<a class="link-btn" href="' + escapeHtml(alt.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' +
          '<svg class="vendor-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7"/><path d="M10 14L21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>' +
          '<span>' + escapeHtml(alt.sourceLabel || "Compatibility proof") + '</span>' +
        '</a>';
    }
    actions += '</div>';

    var factsHtml = "";
    var facts = [];
    if (alt.assembly) facts.push({ k: "Assembly", v: alt.assembly });
    if (alt.status) facts.push({ k: "Status", v: alt.status });
    if (facts.length) {
      factsHtml = '<div class="detail-section"><h3>At a glance</h3><dl class="detail-facts">' +
        facts.map(function (f) {
          return '<dt>' + escapeHtml(f.k) + '</dt><dd>' + escapeHtml(f.v) + '</dd>';
        }).join("") + '</dl></div>';
    }

    detailBody.innerHTML =
      '<div class="detail-gallery">' + main + thumbs + '</div>' +
      '<div class="detail-info">' +
        '<div class="detail-meta">' +
          '<span class="tag">' + escapeHtml(alt.category) + '</span>' +
          (alt.price ? '<span class="detail-price">' + escapeHtml(alt.price) + '</span>' : '') +
          '<span style="color:var(--ink-soft);font-size:13px">' + escapeHtml(vendorText) + '</span>' +
        '</div>' +
        (alt.description ? '<p class="detail-description">' + escapeHtml(alt.description) + '</p>' :
          (alt.notes ? '<p class="detail-description">' + escapeHtml(alt.notes) + '</p>' : '')) +
        factsHtml +
        fitsHtml +
        compatHtml +
        actions +
      '</div>';
  }

  function openDetail(name, trigger) {
    var alt = altByName[name];
    if (!alt || !detail) return;
    renderDetail(alt);
    detail.removeAttribute("hidden");
    detail.classList.add("is-open");
    document.body.style.overflow = "hidden";
    detailTrigger = trigger || document.activeElement;
    setTimeout(function () { if (detailCloseBtn) detailCloseBtn.focus(); }, 20);
  }
  function closeDetail() {
    if (!detail) return;
    detail.classList.remove("is-open");
    detail.setAttribute("hidden", "");
    document.body.style.overflow = "";
    if (detailTrigger && typeof detailTrigger.focus === "function") detailTrigger.focus();
    detailTrigger = null;
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-detail-dismiss]")) { closeDetail(); return; }

    var thumb = e.target.closest("[data-thumb]");
    if (thumb) {
      var src = thumb.getAttribute("data-thumb");
      var mainImg = document.getElementById("detail-main-img");
      if (mainImg) mainImg.src = src;
      detailBody.querySelectorAll(".detail-thumb").forEach(function (t) {
        t.classList.toggle("is-active", t === thumb);
      });
      return;
    }

    var manualJump = e.target.closest("[data-manual-jump]");
    if (manualJump) {
      var mName = manualJump.getAttribute("data-manual-jump");
      closeDetail();
      activateTab("metal-build", { subtab: "manuals" });
      setTimeout(function () {
        showManuals("All", mName);
        syncHash();
        if (manualsSearch) manualsSearch.focus();
      }, 80);
      return;
    }

    var interactive = e.target.closest("a, button, input, [data-zoom]");
    var altCard = e.target.closest(".alt-card");
    if (altCard && !interactive) {
      openDetail(altCard.getAttribute("data-alt-name"), altCard);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (detail && detail.classList.contains("is-open")) { closeDetail(); return; }
      if (modal && modal.classList.contains("is-open")) { closeZoom(); return; }
    }
    if (e.key === "Enter" || e.key === " ") {
      var el = document.activeElement;
      if (el && el.classList && el.classList.contains("alt-card")) {
        e.preventDefault();
        openDetail(el.getAttribute("data-alt-name"), el);
      } else if (el && el.hasAttribute && el.hasAttribute("data-manual-jump")) {
        e.preventDefault();
        el.click();
      }
    }
    if (e.key === "Tab") {
      if (detail && detail.classList.contains("is-open")) {
        var panel = detail.querySelector(".detail-panel");
        if (panel) trapFocus(panel, e);
      } else if (modal && modal.classList.contains("is-open")) {
        trapFocus(modal, e);
      }
    }
  });

  // ---------- MANUAL → ALTERNATIVE JUMP ----------
  document.addEventListener("click", function (e) {
    var link = e.target.closest("[data-alt-jump]");
    if (!link) return;
    e.preventDefault();
    var name = link.getAttribute("data-alt-jump");
    activateTab("metal-build", { subtab: "alternatives" });
    setTimeout(function () {
      resetAlternatives();
      var card = altGrid.querySelector('[data-alt-name="' + name.replace(/"/g, '\\"') + '"]');
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        openDetail(name, card);
      }
    }, 80);
  });
})();
