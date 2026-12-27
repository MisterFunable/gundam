(function () {
  var manuals = window.MANUALS || [];
  var manualSources = window.MANUAL_SOURCES || [];
  var alternatives = window.ALTERNATIVES || [];
  var altCategories = window.ALT_CATEGORIES || [{ key: "All", label: "All" }];
  var manualAltLinks = window.MANUAL_ALT_LINKS || {};
  var seriesNames = window.MANUAL_SERIES_NAMES || {};
  function seriesName(key) { return seriesNames[key] || key; }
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
  function largeUrl(image) {
    return image.replace(/\/([^/]+)\.(png|jpe?g)$/i, "/large/$1.webp");
  }

  // Manuals a part is listed under, whichever of the two data files says so.
  function manualsForPart(alt) {
    var names = (alt.compatibleWith || []).slice();
    Object.keys(manualAltLinks).forEach(function (manual) {
      if (manualAltLinks[manual].indexOf(alt.name) !== -1 && names.indexOf(manual) === -1) names.push(manual);
    });
    return names;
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
  var MANUAL_DEFAULTS = { filter: "All", type: "All", sort: "series", query: "" };
  var manualsState = Object.assign({}, MANUAL_DEFAULTS);
  var altState = { filter: "All", query: "" };
  var openPart = null;
  var partPushed = false;

  function currentView() {
    return currentTab === "metal-build" ? currentSubTab : currentTab;
  }

  // The view, search and filters live in the address, so any list can be shared
  // and Back returns to the previous view.
  function currentUrl() {
    var view = currentView();
    var params = new URLSearchParams();
    if (view === "manuals") {
      if (manualsState.filter !== "All") params.set("series", manualsState.filter);
      if (manualsState.type !== "All") params.set("type", manualsState.type);
      if (manualsState.sort !== MANUAL_DEFAULTS.sort) params.set("sort", manualsState.sort);
      if (manualsState.query) params.set("q", manualsState.query);
    } else if (view === "alternatives") {
      if (altState.filter !== "All") params.set("category", altState.filter);
      if (altState.query) params.set("q", altState.query);
      if (openPart) params.set("part", openPart);
    }
    var query = params.toString();
    return location.pathname + (query ? "?" + query : "") + "#" + view;
  }
  // push: a new step for Back. Otherwise the current step is updated in place.
  function syncUrl(push) {
    var url = currentUrl();
    if (url === location.pathname + location.search + location.hash) return;
    // Safari throws when the address changes too often, for example while typing.
    try { history[push ? "pushState" : "replaceState"](null, "", url); } catch (e) { /* keep the old address */ }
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
    if (!opts.silent) {
      syncUrl(true);
      window.scrollTo(0, 0);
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
    if (!opts.silent) {
      syncUrl(true);
      window.scrollTo(0, 0);
    }
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.preventDefault();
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
        activateTab(next.getAttribute("data-tab"));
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
    else if (name === "metal-build") activateTab(name, { silent: true, force: true, subtab: "manuals" });
    else if (name && has("data-panel")) activateTab(name, { silent: true, force: true });
    else if (!name || !currentTab) activateTab("home", { silent: true, force: true });
  }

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
  var manualsType = document.getElementById("manuals-type");
  var manualsSort = document.getElementById("manuals-sort");
  var SORTS = {
    series: null,
    newest: function (a, b) { return a.release < b.release ? 1 : a.release > b.release ? -1 : 0; },
    oldest: function (a, b) { return a.release < b.release ? -1 : a.release > b.release ? 1 : 0; },
    name: function (a, b) { return a.name.localeCompare(b.name, "en", { numeric: true }); }
  };

  function renderManuals() {
    if (!manualsGrid) return;
    var filtered = manuals.filter(function (m) {
      if (manualsState.filter !== "All" && m.series !== manualsState.filter) return false;
      if (manualsState.type !== "All" && m.type !== manualsState.type) return false;
      return matches([m.name, m.series, seriesName(m.series), m.type, releaseLabel(m.release)].join(" "), manualsState.query);
    });
    if (SORTS[manualsState.sort]) filtered.sort(SORTS[manualsState.sort]);

    if (manualsCount) {
      manualsCount.textContent = filtered.length + " / " + manuals.length + " manuals";
    }

    if (!filtered.length) {
      manualsGrid.innerHTML = '<div class="no-results"><p>No manuals match your search.</p><button type="button" class="btn" data-clear="manuals">Clear search and filters</button></div>';
      return;
    }

    manualsGrid.innerHTML = filtered.map(function (m) {
      var mediaHtml = m.image
        ? '<button type="button" class="card-media" data-zoom="' + escapeHtml(m.image) + '" data-zoom-name="' + escapeHtml(m.name) + '" aria-label="Zoom image of ' + escapeHtml(m.name) + '"><img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(m.image)) + '" alt="" width="400" height="500"></button>'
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
            '<h3 class="card-name">' + escapeHtml(m.name) + '</h3>' +
            '<div class="card-meta">' +
              '<span class="tag ' + tagClass("series", m.series) + '" title="' + escapeHtml(seriesName(m.series)) + '">' + escapeHtml(m.series) + '</span>' +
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
      var count = k === "All" ? manuals.length : manuals.filter(function (m) { return m.series === k; }).length;
      return '<button type="button" class="chip" data-filter="' + escapeHtml(k) + '">' + escapeHtml(seriesName(k)) + ' <span class="chip-count">' + count + '</span></button>';
    }).join("");
    manualsFilters.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      manualsState.filter = btn.getAttribute("data-filter");
      setFilter(manualsFilters, manualsState.filter);
      renderManuals();
      syncUrl();
    });
  }

  if (manualsSearch) {
    manualsSearch.addEventListener("input", function () {
      manualsState.query = manualsSearch.value.trim();
      renderManuals();
      syncUrl();
    });
  }

  [[manualsType, "type"], [manualsSort, "sort"]].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener("change", function () {
      manualsState[pair[1]] = pair[0].value;
      renderManuals();
      syncUrl();
    });
  });

  // Unknown values fall back to the defaults, so an old or edited link still works.
  function showManuals(wanted) {
    var known = manuals.some(function (m) { return m.series === wanted.filter; });
    var knownType = manuals.some(function (m) { return m.type === wanted.type; });
    manualsState.filter = known ? wanted.filter : MANUAL_DEFAULTS.filter;
    manualsState.type = knownType ? wanted.type : MANUAL_DEFAULTS.type;
    manualsState.sort = Object.prototype.hasOwnProperty.call(SORTS, wanted.sort) ? wanted.sort : MANUAL_DEFAULTS.sort;
    manualsState.query = wanted.query || "";
    if (manualsSearch) manualsSearch.value = manualsState.query;
    if (manualsFilters) setFilter(manualsFilters, manualsState.filter);
    if (manualsType) manualsType.value = manualsState.type;
    if (manualsSort) manualsSort.value = manualsState.sort;
    renderManuals();
  }

  // ---------- IMAGE ZOOM MODAL ----------
  var modal = document.getElementById("modal");
  var modalImg = document.getElementById("modal-img");
  var modalClose = document.getElementById("modal-close");
  var modalTrigger = null;

  var modalFull = document.getElementById("modal-full");

  function openZoom(src, alt, trigger) {
    if (!modal || !modalImg) return;
    modalImg.src = largeUrl(src);
    if (modalFull) modalFull.href = src;
    modalImg.alt = alt || "";
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    modalTrigger = trigger || document.activeElement;
    setTimeout(function () { if (modalClose) modalClose.focus(); }, 20);
  }
  function closeZoom() {
    if (!modal) return;
    modal.classList.remove("is-open");
    if (modalImg) { modalImg.removeAttribute("src"); modalImg.alt = ""; }
    document.body.style.overflow = "";
    if (modalTrigger && typeof modalTrigger.focus === "function") modalTrigger.focus();
    modalTrigger = null;
  }

  document.addEventListener("click", function (e) {
    var zoomTrigger = e.target.closest("[data-zoom]");
    if (zoomTrigger) {
      openZoom(zoomTrigger.getAttribute("data-zoom"), zoomTrigger.getAttribute("data-zoom-name"), zoomTrigger);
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

  function renderAlternatives() {
    if (!altGrid) return;
    var filtered = alternatives.filter(function (a) {
      if (altState.filter !== "All" && a.category !== altState.filter) return false;
      return matches([a.name, a.category, a.vendor, a.notes].concat(a.fits, manualsForPart(a)).join(" "), altState.query);
    });

    if (altCount) altCount.textContent = filtered.length + " / " + alternatives.length + " alternatives";

    if (!filtered.length) {
      altGrid.innerHTML = '<div class="no-results"><p>No parts match your search.</p><button type="button" class="btn" data-clear="alternatives">Clear search and filters</button></div>';
      return;
    }

    altGrid.innerHTML = filtered.map(function (a) {
      var mediaHtml = a.image
        ? '<div class="card-media"><img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(a.image)) + '" alt="" width="400" height="400"></div>'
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
        '<article class="card alt-card" data-alt-name="' + escapeHtml(a.name) + '">' +
          mediaHtml +
          '<div class="card-body">' +
            '<h3 class="card-name"><button type="button" class="card-open" aria-haspopup="dialog">' + escapeHtml(a.name) + '</button></h3>' +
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
      syncUrl();
    });
  }

  if (altSearch) {
    altSearch.addEventListener("input", function () {
      altState.query = altSearch.value.trim();
      renderAlternatives();
      syncUrl();
    });
  }

  function showAlternatives(category, query) {
    var filter = alternatives.some(function (a) { return a.category === category; }) ? category : "All";
    // Nothing to redraw, which also keeps keyboard focus on the card just closed.
    if (altGrid.children.length && filter === altState.filter && (query || "") === altState.query) return;
    altState.filter = filter;
    altState.query = query || "";
    if (altSearch) altSearch.value = altState.query;
    if (altFilters) setFilter(altFilters, altState.filter);
    renderAlternatives();
  }

  document.addEventListener("click", function (e) {
    var clear = e.target.closest("[data-clear]");
    if (!clear) return;
    if (clear.getAttribute("data-clear") === "manuals") {
      showManuals({});
      manualsSearch.focus();
    } else {
      showAlternatives("All", "");
      altSearch.focus();
    }
    syncUrl();
  });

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
    var compatible = manualsForPart(alt);
    if (compatible.length) {
      compatHtml = '<div class="detail-section"><h3>Compatible with</h3><div class="detail-chips">' +
        compatible.map(function (n) {
          return '<button type="button" class="tag link" data-manual-jump="' + escapeHtml(n) + '">' + escapeHtml(n) + '</button>';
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
          '<span class="detail-vendor">' + escapeHtml(vendorText) + '</span>' +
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
    openPart = name;
    setTimeout(function () { if (detailCloseBtn) detailCloseBtn.focus(); }, 20);
  }
  function hideDetail() {
    if (!detail || !openPart) return;
    openPart = null;
    partPushed = false;
    detail.classList.remove("is-open");
    detail.setAttribute("hidden", "");
    document.body.style.overflow = "";
    if (detailTrigger && typeof detailTrigger.focus === "function") detailTrigger.focus();
    detailTrigger = null;
  }
  function closeDetail() {
    var goBack = partPushed;
    hideDetail();
    // Opening the part added a step for Back, so closing it takes that step back.
    if (goBack) history.back(); else syncUrl();
  }
  function partButton(name) {
    var card = Array.prototype.filter.call(altGrid.querySelectorAll(".alt-card"), function (c) {
      return c.getAttribute("data-alt-name") === name;
    })[0];
    return card && card.querySelector(".card-open");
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
      hideDetail();
      showManuals({ query: mName });
      activateTab("metal-build", { subtab: "manuals" });
      if (manualsSearch) manualsSearch.focus({ preventScroll: true });
      return;
    }

    var altCard = e.target.closest(".alt-card");
    if (altCard && !e.target.closest("a")) {
      openDetail(altCard.getAttribute("data-alt-name"), altCard.querySelector(".card-open"));
      syncUrl(true);
      partPushed = true;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (detail && detail.classList.contains("is-open")) { closeDetail(); return; }
      if (modal && modal.classList.contains("is-open")) { closeZoom(); return; }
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
    showAlternatives("All", "");
    activateTab("metal-build", { subtab: "alternatives", silent: true });
    openDetail(name, partButton(name));
    syncUrl(true);
    window.scrollTo(0, 0);
  });

  // ---------- ADDRESS → PAGE ----------
  function applyUrl() {
    var params = new URLSearchParams(location.search);
    hideDetail();
    if (modal && modal.classList.contains("is-open")) closeZoom();
    openFromHash();
    if (currentView() === "manuals") {
      showManuals({ filter: params.get("series"), type: params.get("type"), sort: params.get("sort"), query: params.get("q") });
    } else if (currentView() === "alternatives") {
      showAlternatives(params.get("category"), params.get("q"));
      var part = params.get("part");
      if (part) openDetail(part, partButton(part));
    }
  }
  showManuals({});
  showAlternatives("All", "");
  applyUrl();
  // popstate also fires when a #link on the page is followed.
  window.addEventListener("popstate", applyUrl);
})();
