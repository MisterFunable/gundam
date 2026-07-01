(function () {
  var manuals = window.MANUALS || [];
  var manualSources = window.MANUAL_SOURCES || [];
  var alternatives = window.ALTERNATIVES || [];
  var altCategories = window.ALT_CATEGORIES || [{ key: "All", label: "All" }];
  var manualAltLinks = window.MANUAL_ALT_LINKS || {};

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str == null ? "" : str;
    return div.innerHTML;
  }

  function tagClass(prefix, val) {
    return prefix + "-" + String(val).replace(/[^A-Za-z0-9]/g, "-");
  }

  function isExternal(href) {
    return /^https?:\/\//i.test(href);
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

  // ---------- TABS ----------
  var tabButtons = document.querySelectorAll("[data-tab]");
  var panels = document.querySelectorAll(".tab-panel");

  function activateTab(name) {
    tabButtons.forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-tab") === name);
    });
    panels.forEach(function (p) {
      p.classList.toggle("is-active", p.getAttribute("data-panel") === name);
    });
    if (history && history.replaceState) {
      history.replaceState(null, "", "#" + name);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activateTab(btn.getAttribute("data-tab"));
    });
  });

  var initial = (location.hash || "").replace(/^#/, "");
  if (initial && document.querySelector('[data-panel="' + initial + '"]')) {
    activateTab(initial);
  }

  // ---------- MANUAL SOURCES LIST ----------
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

  var manualsState = { filter: "All", query: "" };

  function renderManuals() {
    if (!manualsGrid) return;
    var q = manualsState.query.toLowerCase();
    var filtered = manuals.filter(function (m) {
      if (manualsState.filter !== "All" && m.series !== manualsState.filter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().indexOf(q) !== -1 ||
        String(m.series).toLowerCase().indexOf(q) !== -1 ||
        String(m.type).toLowerCase().indexOf(q) !== -1
      );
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
        ? '<div class="card-media" data-zoom="' + escapeHtml(m.image) + '"><img loading="lazy" src="' + escapeHtml(m.image) + '" alt="' + escapeHtml(m.name) + '"></div>'
        : '<div class="card-media no-image">PDF</div>';

      var pdfLabel = isExternal(m.pdf) ? "View manual" : "Download PDF";
      var pdfIcon = isExternal(m.pdf)
        ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>'
        : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

      var alts = manualAltLinks[m.name];
      var altHtml = "";
      if (alts && alts.length) {
        altHtml = '<div class="alt-inline"><strong>Alternatives</strong>' +
          alts.map(function (a) {
            return '<a href="#" data-alt-jump="' + escapeHtml(a) + '">' + escapeHtml(a) + '</a>';
          }).join("") +
          '</div>';
      }

      return (
        '<article class="card">' +
          mediaHtml +
          '<div class="card-body">' +
            '<div class="card-name">' + escapeHtml(m.name) + '</div>' +
            '<div class="card-meta">' +
              '<span class="tag ' + tagClass("series", m.series) + '">' + escapeHtml(m.series) + '</span>' +
              '<span class="tag ' + tagClass("type", m.type) + '">' + escapeHtml(m.type) + '</span>' +
            '</div>' +
            altHtml +
            '<div class="card-actions">' +
              '<a class="link-btn primary" href="' + escapeHtml(m.pdf) + '" target="_blank" rel="noopener noreferrer">' +
                pdfIcon + '<span>' + pdfLabel + '</span>' +
              '</a>' +
            '</div>' +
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
    manualsFilters.innerHTML = seriesKeys.map(function (k, i) {
      return '<button class="chip' + (i === 0 ? " is-active" : "") + '" data-filter="' + escapeHtml(k) + '">' + escapeHtml(k) + '</button>';
    }).join("");
    manualsFilters.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      manualsState.filter = btn.getAttribute("data-filter");
      manualsFilters.querySelectorAll(".chip").forEach(function (c) {
        c.classList.toggle("is-active", c === btn);
      });
      renderManuals();
    });
  }

  if (manualsSearch) {
    manualsSearch.addEventListener("input", function () {
      manualsState.query = manualsSearch.value.trim();
      renderManuals();
    });
  }

  renderManuals();

  // ---------- MODAL ZOOM ----------
  var modal = document.getElementById("modal");
  var modalImg = document.getElementById("modal-img");
  var modalClose = document.getElementById("modal-close");

  document.addEventListener("click", function (e) {
    var target = e.target.closest("[data-zoom]");
    if (target && modal && modalImg) {
      modalImg.src = target.getAttribute("data-zoom");
      modal.classList.add("is-open");
      document.body.style.overflow = "hidden";
    }
  });

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    if (modalImg) modalImg.src = "";
    document.body.style.overflow = "";
  }
  if (modal) modal.addEventListener("click", function (e) {
    if (e.target === modal || e.target === modalClose) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeModal();
  });

  // ---------- ALTERNATIVES ----------
  var altGrid = document.getElementById("alt-grid");
  var altCount = document.getElementById("alt-count");
  var altSearch = document.getElementById("alt-search");
  var altFilters = document.getElementById("alt-filters");
  var altState = { filter: "All", query: "" };

  function renderAlternatives() {
    if (!altGrid) return;
    var q = altState.query.toLowerCase();
    var filtered = alternatives.filter(function (a) {
      if (altState.filter !== "All" && a.category !== altState.filter) return false;
      if (!q) return true;
      var hay = (a.name + " " + a.category + " " + a.vendor + " " + (a.notes || "") + " " + (a.fits || []).join(" ")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (altCount) altCount.textContent = filtered.length + " / " + alternatives.length + " alternatives";

    if (!filtered.length) {
      altGrid.innerHTML = '<div class="no-results">Nothing matches. Try clearing filters.</div>';
      return;
    }

    altGrid.innerHTML = filtered.map(function (a) {
      var mediaHtml = a.image
        ? '<div class="card-media" data-zoom="' + escapeHtml(a.image) + '"><img loading="lazy" src="' + escapeHtml(a.image) + '" alt="' + escapeHtml(a.name) + '"></div>'
        : '<div class="card-media no-image">' + escapeHtml(a.category || "ALT") + '</div>';

      var fitsHtml = (a.fits && a.fits.length)
        ? '<div class="fits">' + a.fits.map(function (f) { return '<span>' + escapeHtml(f) + '</span>'; }).join("") + '</div>'
        : "";

      return (
        '<article class="card alt-card" data-alt-name="' + escapeHtml(a.name) + '">' +
          mediaHtml +
          '<div class="card-body">' +
            '<div class="card-name">' + escapeHtml(a.name) + '</div>' +
            '<div class="card-meta">' +
              '<span class="tag">' + escapeHtml(a.category) + '</span>' +
              (a.price ? '<span class="card-price">' + escapeHtml(a.price) + '</span>' : '') +
            '</div>' +
            (a.notes ? '<div class="card-notes">' + escapeHtml(a.notes) + '</div>' : '') +
            fitsHtml +
            (function () {
              var vk = vendorFromUrl(a.url);
              var label = "Search " + vendorLabel(vk);
              return '<div class="card-actions">' +
                '<a class="link-btn primary" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener noreferrer">' +
                  VENDOR_ICONS[vk] +
                  '<span>' + escapeHtml(label) + '</span>' +
                '</a>' +
              '</div>';
            })() +
          '</div>' +
        '</article>'
      );
    }).join("");
  }

  if (altFilters) {
    altFilters.innerHTML = altCategories.map(function (c, i) {
      return '<button class="chip' + (i === 0 ? " is-active" : "") + '" data-filter="' + escapeHtml(c.key) + '">' + escapeHtml(c.label) + '</button>';
    }).join("");
    altFilters.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      altState.filter = btn.getAttribute("data-filter");
      altFilters.querySelectorAll(".chip").forEach(function (c) {
        c.classList.toggle("is-active", c === btn);
      });
      renderAlternatives();
    });
  }

  if (altSearch) {
    altSearch.addEventListener("input", function () {
      altState.query = altSearch.value.trim();
      renderAlternatives();
    });
  }

  renderAlternatives();

  // ---------- JUMP FROM MANUAL ALT LINK TO ALT CATALOG ----------
  document.addEventListener("click", function (e) {
    var link = e.target.closest("[data-alt-jump]");
    if (!link) return;
    e.preventDefault();
    var name = link.getAttribute("data-alt-jump");
    activateTab("alternatives");
    setTimeout(function () {
      var card = document.querySelector('[data-alt-name="' + name.replace(/"/g, '\\"') + '"]');
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.style.transition = "outline-color .4s";
        card.style.outline = "3px solid var(--rx-yellow)";
        setTimeout(function () { card.style.outline = "3px solid transparent"; }, 1400);
      }
    }, 60);
  });
})();
