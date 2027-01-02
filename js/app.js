(function () {
  var R = window.MechRender;
  var manuals = window.MANUALS || [];
  var alternatives = window.ALTERNATIVES || [];
  var seriesNames = window.MANUAL_SERIES_NAMES || {};
  var brands = window.BRANDS || [];
  var altCategories = window.ALT_CATEGORIES || [{ key: "All", label: "All" }];
  var manualAltLinks = window.MANUAL_ALT_LINKS || {};
  var altByName = alternatives.reduce(function (acc, a) { acc[a.name] = a; return acc; }, {});

  var escapeHtml = R.escapeHtml, matches = R.matches, plural = R.plural, manualStatus = R.manualStatus,
    altStatusOf = R.altStatusOf;

  // Every page says where the site root is ("", "../" or "../../") and which page
  // it is: "home", "metal-build", "mb-alternatives" or "release" (one release).
  var html = document.documentElement;
  var ROOT = html.getAttribute("data-root") || "";
  var PAGE = html.getAttribute("data-page") || "home";
  var TODAY = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // Japanese release dates

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function setFilter(container, key) {
    container.querySelectorAll("[data-filter]").forEach(function (c) {
      var on = c.getAttribute("data-filter") === key;
      c.classList.toggle("is-active", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setSelect(select, value) {
    if (select) select.value = value;
  }

  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* private mode or storage off: carry on without it */ }
    return null;
  }

  var theme = document.getElementById("theme");
  function themeLabel() {
    var label = html.dataset.theme === "light" ? "Dark mode" : "Light mode";
    theme.querySelector("span").textContent = theme.title = label;
    theme.setAttribute("aria-label", label);
    theme.querySelector("svg").innerHTML = html.dataset.theme === "light"
      ? '<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>'
      : '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>';
  }
  if (theme) {
    themeLabel();
    theme.onclick = function () {
      html.dataset.theme = html.dataset.theme === "light" ? "dark" : "light";
      store("mechenable-theme", html.dataset.theme);
      themeLabel();
    };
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

  // ---------- NAV ----------
  // Metal Build and MB Alternatives are pages of their own. Home, Saved,
  // Resources and About swap in place.
  var panels = document.querySelectorAll(".tab-panel");
  var navLinks = document.querySelectorAll("[data-nav]");
  var currentPanel = null;

  function hasPanel(name) {
    return Array.prototype.some.call(panels, function (p) { return p.getAttribute("data-panel") === name; });
  }

  function activatePanel(name, opts) {
    opts = opts || {};
    if (!hasPanel(name)) return;
    navLinks.forEach(function (link) {
      var on = link.getAttribute("data-nav") === name;
      if (!link.classList.contains("tab")) return;
      link.classList.toggle("is-active", on);
      if (on) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    });
    panels.forEach(function (p) {
      var on = p.getAttribute("data-panel") === name;
      p.classList.toggle("is-active", on);
      if (on) p.removeAttribute("hidden"); else p.setAttribute("hidden", "");
    });
    currentPanel = name;
    if (name === "saved") renderSaved();
    if (!opts.silent) {
      var nextHash = name === "home" ? "" : "#" + name;
      if (location.hash !== nextHash) history.pushState(null, "", location.pathname + nextHash);
      scrollToTop();
    }
  }

  if (PAGE === "home") {
    navLinks.forEach(function (link) {
      link.addEventListener("click", function (e) {
        var name = link.getAttribute("data-nav");
        if (!hasPanel(name) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        activatePanel(name);
      });
    });
    var openFromHash = function () {
      var name = (location.hash || "").replace(/^#/, "");
      if (hasPanel(name)) activatePanel(name, { silent: true });
      else if (!currentPanel || !location.hash) activatePanel("home", { silent: true });
    };
    // popstate covers Back and Forward as well as a typed #link.
    window.addEventListener("popstate", openFromHash);
  }

  // The less frequent links collapse behind More on small screens.
  var navToggle = document.querySelector(".nav-toggle");
  if (navToggle) {
    var menu = document.getElementById("nav-more");
    function toggleNavigation(open) {
      navToggle.setAttribute("aria-expanded", String(open));
    }
    navToggle.addEventListener("click", function () {
      toggleNavigation(navToggle.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("click", function (e) {
      if (!navToggle.contains(e.target)) toggleNavigation(false);
    });
    document.addEventListener("focusin", function (e) {
      if (!menu.contains(e.target) && !navToggle.contains(e.target)) toggleNavigation(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && navToggle.getAttribute("aria-expanded") === "true") {
        toggleNavigation(false);
        navToggle.focus();
      }
    });
  }

  // Arrow keys still walk the main nav, as they did when it was a tab list.
  var navBar = document.querySelector(".tabs");
  if (navBar) {
    navBar.addEventListener("keydown", function (e) {
      var links = Array.prototype.slice.call(navBar.querySelectorAll(".tab"))
        .filter(function (el) { return el.offsetParent !== null; });
      var idx = links.indexOf(document.activeElement);
      if (idx === -1) return;
      var next = null;
      if (e.key === "ArrowRight") next = links[(idx + 1) % links.length];
      else if (e.key === "ArrowLeft") next = links[(idx - 1 + links.length) % links.length];
      else if (e.key === "Home") next = links[0];
      else if (e.key === "End") next = links[links.length - 1];
      if (next) { e.preventDefault(); next.focus(); }
    });
  }

  // ---------- MONEY ----------
  // Prices are stored as the shop showed them. The reader picks a currency and
  // everything else is converted with a daily exchange rate, marked "≈".
  var CURRENCIES = ["USD", "EUR", "GBP", "JPY", "CLP", "MXN", "ARS", "BRL", "PEN", "COP", "CAD", "AUD"];
  var REGION_CURRENCY = { US: "USD", GB: "GBP", JP: "JPY", CL: "CLP", MX: "MXN", AR: "ARS", BR: "BRL", PE: "PEN", CO: "COP", CA: "CAD", AU: "AUD" };
  "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ").forEach(function (region) {
    REGION_CURRENCY[region] = "EUR";
  });
  var CURRENCY_KEY = "mechenable.currency";
  var RATES_KEY = "mechenable.rates";
  var RATES_TTL = 12 * 60 * 60 * 1000;
  var RATES_URLS = [
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json",
    "https://latest.currency-api.pages.dev/v1/currencies/usd.min.json"
  ];
  var fallbackRates = window.RATES_FALLBACK || { date: "", usd: { usd: 1 } };

  // Where the clock is set says more than the language: many browsers in Chile
  // report a bare "es", or "en-US".
  var ZONE_CURRENCY = [
    [/^(America\/(Santiago|Punta_Arenas|Coyhaique)|Pacific\/Easter)$/, "CLP"],
    [/^America\/(Argentina\/.+|Buenos_Aires)$/, "ARS"],
    [/^America\/Lima$/, "PEN"],
    [/^America\/Bogota$/, "COP"],
    [/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Cuiaba)$/, "BRL"],
    [/^America\/(Mexico_City|Monterrey|Merida|Cancun|Tijuana|Chihuahua|Hermosillo|Mazatlan)$/, "MXN"],
    [/^Asia\/Tokyo$/, "JPY"],
    [/^Europe\/London$/, "GBP"],
    [/^Australia\//, "AUD"]
  ];

  function guessCurrency() {
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* language is next */ }
    for (var z = 0; z < ZONE_CURRENCY.length; z++) {
      if (ZONE_CURRENCY[z][0].test(zone)) return ZONE_CURRENCY[z][1];
    }
    // Then the region in "es-CL" or "zh-Hant-TW".
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    for (var i = 0; i < langs.length; i++) {
      var region = /-([A-Za-z]{2})(?:-|$)/.exec(String(langs[i]));
      if (region && REGION_CURRENCY[region[1].toUpperCase()]) return REGION_CURRENCY[region[1].toUpperCase()];
    }
    return "USD";
  }

  // Takes what a rates source sent and keeps only what can be trusted: a date,
  // and for each currency a positive number within reach of the saved table.
  // Returns null when most of it is unusable.
  function readRates(data) {
    if (!data || typeof data !== "object" || !data.usd || typeof data.usd !== "object") return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.date))) return null;
    var table = { usd: 1 };
    var good = 0;
    CURRENCIES.forEach(function (code) {
      var key = code.toLowerCase();
      if (key === "usd") return;
      var value = data.usd[key];
      var saved = fallbackRates.usd[key];
      var ok = typeof value === "number" && isFinite(value) && value > 0 &&
        (!saved || (value > saved / 20 && value < saved * 20));
      if (ok) { table[key] = value; good++; }
      else if (saved) table[key] = saved;
    });
    return good >= (CURRENCIES.length - 1) / 2 ? { date: String(data.date), usd: table } : null;
  }

  var savedCurrency = store(CURRENCY_KEY);
  var currency = CURRENCIES.indexOf(savedCurrency) !== -1 ? savedCurrency : guessCurrency();
  var rates = { date: fallbackRates.date, usd: fallbackRates.usd, source: "saved" };

  function money() {
    return { currency: currency, rates: rates.usd };
  }

  var ratesFresh = false;
  (function loadCachedRates() {
    var cached = null;
    try { cached = JSON.parse(store(RATES_KEY) || "null"); } catch (e) { cached = null; }
    var table = readRates(cached);
    if (!table || typeof cached.fetchedAt !== "number") return;
    // An older cache than the table shipped with the site is no use.
    if (table.date < fallbackRates.date) return;
    rates = { date: table.date, usd: table.usd, source: "cache" };
    var age = Date.now() - cached.fetchedAt;
    ratesFresh = age >= 0 && age < RATES_TTL;
  })();

  function fetchRates(index) {
    if (index >= RATES_URLS.length || !window.fetch) return;
    window.fetch(RATES_URLS[index]).then(function (response) {
      if (!response.ok) throw new Error("rates " + response.status);
      return response.json();
    }).then(function (data) {
      var table = readRates(data);
      if (!table) throw new Error("rates unreadable");
      rates = { date: table.date, usd: table.usd, source: "live" };
      store(RATES_KEY, JSON.stringify({ fetchedAt: Date.now(), date: table.date, usd: table.usd }));
      renderPrices();
    }).catch(function () {
      fetchRates(index + 1);
    });
  }

  var currencySelects = document.querySelectorAll("[data-currency]");
  currencySelects.forEach(function (select) {
    select.innerHTML = CURRENCIES.map(function (code) {
      return '<option value="' + code + '">' + code + '</option>';
    }).join("");
    select.value = currency;
    select.addEventListener("change", function () {
      currency = select.value;
      store(CURRENCY_KEY, currency);
      currencySelects.forEach(function (other) { other.value = currency; });
      renderPrices();
    });
  });

  // Says plainly what a "≈" price is, and how old the rate behind it is.
  function renderRateNotes() {
    var when = R.dayLabel(rates.date) || "an unknown date";
    var rate = rates.source === "saved"
      ? "saved rates from " + when
      : "rates from " + when;
    document.querySelectorAll("[data-rate-note]").forEach(function (el) {
      if (el.getAttribute("data-rate-note") === "msrp") {
        var checked = document.querySelector(".after-tag") && window.PRICE_CHECK;
        el.textContent = "Japanese list prices include tax." +
          (checked ? " Aftermarket prices are shop listings from " + R.dayLabel(checked.checked) + "." : "") +
          (currency === "JPY" ? "" : " Estimates (≈) use " + rate + ".");
      } else {
        el.textContent = "Estimates (≈) use " + rate + ". Check the listing for today’s price.";
      }
    });
  }

  // The native disclosure also works when JavaScript is unavailable.
  var about = document.querySelector(".list-about");
  if (about) {
    document.addEventListener("click", function (e) {
      if (!about.contains(e.target) || e.target.closest('a[href^="#"]')) about.open = false;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && about.open) {
        about.open = false;
        about.querySelector("summary").focus();
      }
    });
    document.addEventListener("focusin", function (e) {
      if (!about.contains(e.target)) about.open = false;
    });
  }

  // ---------- BOOKMARKS ----------
  // Use the same stable release and part keys as the catalog anchors.
  var SAVED_KEY = "mechenable.saved";
  var savedGrid = document.getElementById("saved-grid");
  var savedCount = document.getElementById("saved-count");
  var items = new Map();
  manuals.forEach(function (m) { items.set(R.saveKey(m.name, false), m); });
  alternatives.forEach(function (a) { items.set(R.saveKey(a.name, true), a); });

  function readSaved() {
    try {
      var keys = JSON.parse(store(SAVED_KEY) || "[]");
      return new Set(keys.filter(function (key) { return items.has(key); }));
    } catch (e) { return new Set(); }
  }
  var saved = readSaved();

  function syncBookmarks() {
    savedCount.hidden = !saved.size;
    savedCount.textContent = saved.size;
    savedCount.parentElement.setAttribute("aria-label", "Saved items, " + saved.size);
    document.querySelectorAll("[data-save]").forEach(function (button) {
      var on = saved.has(button.dataset.save);
      button.setAttribute("aria-pressed", String(on));
      button.title = on ? "Remove from saved" : "Save";
    });
  }

  function renderSaved() {
    if (!savedGrid) return;
    savedGrid.innerHTML = saved.size ? Array.from(saved).reverse().map(function (key) {
      var item = items.get(key);
      var ctx = { root: ROOT, money: money(), noId: true, today: TODAY, seriesNames: seriesNames };
      return key.startsWith("p-") ? R.altCardHtml(item, ctx) : R.manualCardHtml(item, ctx);
    }).join("") : '<div class="no-results"><p>Use the bookmark on a release or part to save it here.</p>' +
      '<a class="btn" href="metal-build/">Browse releases</a> <a class="btn" href="mb-alternatives/">Browse parts</a></div>';
    syncBookmarks();
  }

  document.addEventListener("click", function (e) {
    var button = e.target.closest("[data-save]");
    if (!button) return;
    var key = button.dataset.save;
    var msg = document.getElementById("save-message");
    var next = new Set(saved);
    if (!next.delete(key)) next.add(key);
    var data = JSON.stringify(Array.from(next));
    store(SAVED_KEY, data);
    if (store(SAVED_KEY) !== data) {
      msg.className = "save-error";
      msg.textContent = "Couldn’t save changes. Allow browser storage to use bookmarks.";
      setTimeout(function () { msg.className = "sr-only"; }, 5000);
      return;
    }
    saved = next;
    msg.textContent = items.get(key).name + (saved.has(key) ? " saved" : " removed from saved items");
    if (savedGrid && savedGrid.contains(button)) {
      var index = Array.from(savedGrid.querySelectorAll("[data-save]")).indexOf(button);
      renderSaved();
      var remaining = savedGrid.querySelectorAll("[data-save]");
      (remaining[index] || remaining[index - 1] || savedGrid.querySelector("a")).focus();
    } else syncBookmarks();
  });

  function refreshSaved() {
    saved = readSaved();
    if (currentPanel === "saved") renderSaved();
    else syncBookmarks();
  }
  window.addEventListener("storage", function (e) {
    if (e.key === SAVED_KEY || !e.key) refreshSaved();
  });
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    refreshSaved();
    if (tools) setView(store(layoutKey));
  });

  // ---------- SEARCH WORDS ----------
  // One search for both lists. Exact words first. Only when neither list has
  // them do synonyms, a typo or the release previews count: those name pilots
  // and other machines, and "Freedom" should not list the Justice.
  function releaseWords(m) {
    var o = m.origin || {};
    return [m.name, m.ja, m.series, seriesNames[m.series], m.type, R.releaseLabel(m.release), R.STATUS_TEXT[manualStatus(m, TODAY)] || "", o.kind, o.from].join(" ");
  }
  function partWords(a) {
    return [a.name, a.code, a.brand, a.category, a.vendor, a.notes, a.description, altStatusOf(a), R.categoryLabel(a.category), R.madeForLabel(a)]
      .concat(a.figures || [], a.fits || [], a.compatibleWith || []).join(" ");
  }
  function searchAll(query) {
    if (!query) return { manuals: manuals, parts: alternatives };
    query = query.normalize("NFKC");
    var lookup = R.lookupRelease(query);
    if (lookup) {
      var exact = manuals.filter(lookup);
      if (exact.length || /[a-z]/i.test(query) || query.length >= 8) return { manuals: exact, parts: [] };
    }
    function find(test) {
      return {
        manuals: manuals.filter(function (m) { return test(releaseWords(m), m); }),
        parts: alternatives.filter(function (a) { return test(partWords(a)); })
      };
    }
    function any(r) { return r.manuals.length + r.parts.length > 0; }
    var found = find(function (text) { return matches(text, query); });
    if (any(found)) return found;
    found = find(function (text, m) {
      return m ? matches(text + " " + (m.origin ? m.origin.about : "") + " " + (m.note || ""), query) : false;
    });
    if (!any(found)) {
      found = find(function (text) { return R.matchesLoosely(text, query); });
      found.close = any(found);
    }
    return found;
  }
  // A preview and the grid behind it must honor the same filters.
  function catalogMatches(query) {
    var found = searchAll(query);
    if (manualsGrid) {
      var mState = manualsState;
      found.manuals = found.manuals.filter(function (m) {
        return (mState.series === "All" || m.series === mState.series) &&
          (mState.type === "All" || m.type === mState.type) &&
          matchesManual(m, mState.manual) &&
          (mState.origin === "any" || isFrom(m, mState.origin));
      });
    }
    if (altGrid) {
      var aState = altState;
      found.parts = found.parts.filter(function (a) {
        return (aState.category === "All" || a.category === aState.category) &&
          (aState.figure === "All" || (a.figures || []).indexOf(aState.figure) !== -1) &&
          (aState.status === "All" || altStatusOf(a) === aState.status) &&
          (aState.madeFor === "all" || (R.forMetalBuild(a) ? "metal-build" : "kit") === aState.madeFor) &&
          (aState.maker === "All" || makerOf(a) === aState.maker);
      });
    }
    return found;
  }

  // The other list's matches, under this one, so a search shows both.
  var also = document.getElementById("also");
  var ALSO_MAX = 8;
  function renderAlso(query, found, note) {
    if (!also) return;
    var parts = PAGE === "metal-build";
    var list = query ? (parts ? found.parts : R.sortManuals(found.manuals, "newest")) : [];
    var count = parts ? plural(list.length, "part") : plural(list.length, "Metal Build release");
    also.hidden = !list.length;
    also.innerHTML = list.length
      ? '<div class="section-head"><h2>' + (parts ? "Parts" : "Manuals") + ' <span class="maker-count">' + list.length + '</span></h2>' +
          (list.length > ALSO_MAX ? '<a class="text-btn" href="' + listUrl(parts ? "parts" : "manuals", query) + '">See all ' + list.length + ' →</a>' : '') + '</div>' +
        '<div class="grid">' + list.slice(0, ALSO_MAX).map(parts ? altCard : manualCard).join("") + '</div>'
      : "";
    if (note) {
      note.innerHTML = (found && found.close ? "No exact match for “" + escapeHtml(query) + "”. These are close. " : "") +
        (list.length ? '<a href="#also">' + count + " also " + (list.length === 1 ? "matches" : "match") + '</a>' : "");
      note.hidden = !note.innerHTML;
    }
  }
  function listUrl(kind, query) {
    return ROOT + (kind === "parts" ? "mb-alternatives/" : "metal-build/") + "?q=" + encodeURIComponent(query);
  }
  var TRY = ["Astray", "Hi-Nu", "KOSMOS"];
  function noResultsHtml(kind, state) {
    return '<div class="no-results"><p>' + (state.query ? "No " + kind + " for “" + escapeHtml(state.query) + "”." : "No " + kind + " match these filters.") + '</p>' +
      '<button type="button" class="btn" data-clear="' + (kind === "releases" ? "manuals" : "alternatives") + '">Clear search and filters</button></div>';
  }

  // ---------- MANUALS ----------
  var manualsGrid = document.getElementById("manuals-grid");
  var videoReleases = new Set(((manualsGrid && manualsGrid.dataset.videoReleases) || "").split(" ").filter(Boolean));
  var productVideos = JSON.parse((manualsGrid && manualsGrid.dataset.productVideos) || "{}");
  var manualsCount = document.getElementById("manuals-count");
  var manualsSearch = document.getElementById("manuals-search");
  var manualsFilters = document.getElementById("manuals-filters");
  var manualsType = document.getElementById("manuals-type");
  var manualsSeries = document.getElementById("manuals-series");
  var manualsOrigin = document.getElementById("manuals-origin");
  var manualsSort = document.getElementById("manuals-sort");
  var manualsNote = document.getElementById("manuals-search-note");
  var chronicleGuide = document.querySelector(".chronicle-catalog");
  var MANUAL_SORTS = ["newest", "oldest", "name", "price-asc", "price-desc"];
  var manualsState = { series: "All", type: "All", manual: "any", origin: "any", sort: "newest", query: "" };

  function matchesManual(m, filter) {
    if (filter === "upcoming") return R.isFuture(m.release, TODAY) || manualStatus(m, TODAY) === "upcoming";
    if (filter === "video") return videoReleases.has(R.slug(m.name));
    if (filter === "product-video") return !!productVideos[R.slug(m.name)];
    return filter === "any" || manualStatus(m, TODAY) === filter;
  }

  function manualCard(m) {
    return R.manualCardHtml(m, { root: ROOT, today: TODAY, seriesNames: seriesNames, money: money(),
      videoReleases: videoReleases, preferVideo: manualsState.manual === "video",
      productVideo: manualsState.manual === "product-video" && productVideos[R.slug(m.name)] });
  }

  // "not-anime", or one of the kinds in MANUAL_DESIGNS.
  function isFrom(m, origin) {
    if (!m.origin) return false;
    return origin === "not-anime" ? m.origin.inAnime === false : m.origin.kind === origin;
  }

  function renderManuals() {
    if (!manualsGrid) return;
    var s = manualsState;
    var found = catalogMatches(s.query);
    var filtered = found.manuals;
    renderAlso(s.query, found, manualsNote);
    if (chronicleGuide) chronicleGuide.hidden = !(s.series === "00" ||
      (s.series === "All" && /revealed\s+chronicle/i.test(s.query)));
    manualsCount.textContent = plural(filtered.length, "release");
    updateFilters();

    manualsGrid.innerHTML = filtered.length
      ? R.sortManuals(filtered, s.sort).map(manualCard).join("")
      : noResultsHtml("releases", s);
    syncBookmarks();
  }

  // Fills in whatever is given and resets the rest. The sort order is a
  // preference more than a filter, so it stays unless one is passed.
  function showManuals(opts) {
    opts = opts || {};
    var s = manualsState;
    s.series = manuals.some(function (m) { return m.series === opts.series; }) ? opts.series : "All";
    s.type = manuals.some(function (m) { return m.type === opts.type; }) ? opts.type : "All";
    s.manual = manuals.some(function (m) { return matchesManual(m, opts.manual); }) ? opts.manual : "any";
    s.origin = manuals.some(function (m) { return isFrom(m, opts.origin); }) ? opts.origin : "any";
    if (MANUAL_SORTS.indexOf(opts.sort) !== -1) s.sort = opts.sort;
    s.query = (opts.query || "").trim();
    if (manualsSearch) manualsSearch.value = s.query;
    if (manualsFilters) setFilter(manualsFilters, s.manual);
    setSelect(manualsType, s.type);
    setSelect(manualsSeries, s.series);
    setSelect(manualsOrigin, s.origin);
    setSelect(manualsSort, s.sort);
    renderManuals();
  }

  // Frequencies come from the catalog, including figures that share a part.
  function populateSelect(select, keys, all, names) {
    var counts = new Map();
    keys.forEach(function (key) { counts.set(key, (counts.get(key) || 0) + 1); });
    function label(key) { return (names && names[key]) || key; }
    var choices = Array.from(counts.keys()).sort(function (a, b) {
      return label(a).localeCompare(label(b), "en", { numeric: true });
    });
    select.add(new Option(all, "All"));
    choices.forEach(function (key) { select.add(new Option(label(key) + " (" + counts.get(key) + ")", key)); });
  }

  function quickFilters(container, choices, state, field, render) {
    var shortLabels = { any: "All", has: "Manuals", missing: "Missing", Expansion: "Sets", Part: "Replacements" };
    container.innerHTML = choices.map(function (c) {
      var label = escapeHtml(c.label);
      var text = shortLabels[c.key] ? '<span class="chip-long">' + label + '</span><span class="chip-short">' + shortLabels[c.key] + '</span>' : label;
      return '<button type="button" class="chip" data-filter="' + escapeHtml(c.key) + '">' + text + '</button>';
    }).join("");
    container.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-filter]");
      if (!btn) return;
      state[field] = btn.dataset.filter;
      setFilter(container, state[field]);
      render();
      syncUrl();
    });
  }

  if (manualsFilters) {
    populateSelect(manualsSeries, manuals.map(function (m) { return m.series; }), "All series", seriesNames);
    quickFilters(manualsFilters, [
      { key: "any", label: "All releases" },
      { key: "has", label: "With manual" },
      { key: "video", label: "Manual clips" },
      { key: "product-video", label: "Product videos" },
      { key: "upcoming", label: "Upcoming" },
      { key: "missing", label: "Missing manual" }
    ].filter(function (c) {
      return manuals.some(function (m) { return matchesManual(m, c.key); });
    }), manualsState, "manual", renderManuals);
  }

  if (manualsType) {
    var typeKeys = [];
    manuals.forEach(function (m) {
      if (m.type && typeKeys.indexOf(m.type) === -1) typeKeys.push(m.type);
    });
    manualsType.innerHTML = '<option value="All">All types</option>' + typeKeys.map(function (t) {
      return '<option value="' + escapeHtml(t) + '">' + escapeHtml(t) + '</option>';
    }).join("");
    manualsType.hidden = typeKeys.length < 2;
  }

  if (manualsOrigin) {
    var kinds = [];
    manuals.forEach(function (m) {
      if (m.origin && kinds.indexOf(m.origin.kind) === -1) kinds.push(m.origin.kind);
    });
    manualsOrigin.innerHTML = '<option value="any">All origins</option><option value="not-anime">Not in the anime</option>' + kinds.sort().map(function (k) {
      return '<option value="' + escapeHtml(k) + '">' + escapeHtml(k) + '</option>';
    }).join("");
  }

  [[manualsType, "type"], [manualsSeries, "series"], [manualsOrigin, "origin"], [manualsSort, "sort"]].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener("change", function () {
      manualsState[pair[1]] = pair[0].value;
      renderManuals();
      syncUrl();
    });
  });

  if (manualsSearch) {
    manualsSearch.addEventListener("input", function () {
      manualsState.query = manualsSearch.value.trim();
      renderManuals();
      syncUrl();
    });
  }

  // ---------- MB ALTERNATIVES ----------
  var altGrid = document.getElementById("alt-grid");
  var altCount = document.getElementById("alt-count");
  var altSearch = document.getElementById("alt-search");
  var altFilters = document.getElementById("alt-filters");
  var altStatus = document.getElementById("alt-status");
  var altMaker = document.getElementById("alt-maker");
  var altFor = document.getElementById("alt-for");
  var altSort = document.getElementById("alt-sort");
  var altGroup = document.getElementById("alt-group");
  var altNote = document.getElementById("alt-search-note");
  var altFigure = document.getElementById("alt-figure");
  var ALT_GROUPS = ["type", "brand", "figure", "none"];
  var ALT_SORTS = ["default", "price-asc", "price-desc", "name"];
  var NO_MAKER = "-";
  var altState = { category: "All", status: "All", madeFor: "all", maker: "All", figure: "All", sort: "default", group: "none", query: "", part: "" };

  function makerOf(a) {
    return a.brand || NO_MAKER;
  }

  function altCard(a) {
    return R.altCardHtml(a, { root: ROOT, money: money() });
  }

  // Prices come in several currencies, so they are compared in US dollars.
  // Anything without a price goes last, whichever way the sort runs.
  function sortAlternatives(list, by) {
    if (by === "default") return list;
    return list.map(function (a, i) {
      return { a: a, i: i, usd: R.convert(a.priceAmount, a.priceCurrency, "USD", rates.usd) };
    }).sort(function (x, y) {
      if (by === "name") {
        return R.normalize(x.a.name).localeCompare(R.normalize(y.a.name), "en", { numeric: true }) || x.i - y.i;
      }
      if ((x.usd == null) !== (y.usd == null)) return x.usd == null ? 1 : -1;
      if (x.usd != null && x.usd !== y.usd) return (x.usd - y.usd) * (by === "price-desc" ? -1 : 1);
      return x.i - y.i;
    }).map(function (x) { return x.a; });
  }

  function renderAlternatives() {
    if (!altGrid) return;
    var s = altState;
    var found = catalogMatches(s.query);
    var filtered = found.parts;
    renderAlso(s.query, found, altNote);
    altCount.textContent = plural(filtered.length, "part");
    updateFilters();

    // A part can list multiple figures. Don't repeat it under other figure
    // headings when a single figure has already been selected.
    var group = s.figure !== "All" && s.group === "figure" ? "none" : s.group;
    altGrid.innerHTML = filtered.length
      ? R.alternativesHtml(sortAlternatives(filtered, s.sort), group, { root: ROOT, money: money() }, brands)
      : noResultsHtml("parts", s);
    syncBookmarks();
  }

  function showAlternatives(opts) {
    opts = opts || {};
    var s = altState;
    s.category = alternatives.some(function (a) { return a.category === opts.category; }) ? opts.category : "All";
    s.status = alternatives.some(function (a) { return altStatusOf(a) === opts.status; }) ? opts.status : "All";
    s.madeFor = (opts.madeFor === "metal-build" || opts.madeFor === "kit") && altFor && !altFor.hidden ? opts.madeFor : "all";
    s.figure = alternatives.some(function (a) { return (a.figures || []).indexOf(opts.figure) !== -1; }) ? opts.figure : "All";
    s.maker = alternatives.some(function (a) { return makerOf(a) === opts.maker; }) ? opts.maker : "All";
    if (ALT_SORTS.indexOf(opts.sort) !== -1) s.sort = opts.sort;
    if (ALT_GROUPS.indexOf(opts.group) !== -1) s.group = opts.group;
    s.query = (opts.query || "").trim();
    setSelect(altGroup, s.group);
    if (altSearch) altSearch.value = s.query;
    if (altFilters) setFilter(altFilters, s.category);
    setSelect(altFor, s.madeFor);
    setSelect(altFigure, s.figure);
    setSelect(altStatus, s.status);
    setSelect(altMaker, s.maker);
    setSelect(altSort, s.sort);
    renderAlternatives();
  }

  if (altFilters) {
    populateSelect(altFigure, alternatives.flatMap(function (a) { return a.figures || []; }), "All figures");
    quickFilters(altFilters, altCategories.filter(function (c) {
      return c.key === "All" || alternatives.some(function (a) { return a.category === c.key; });
    }), altState, "category", renderAlternatives);
    altFor.hidden = !(alternatives.some(R.forMetalBuild) && alternatives.some(function (a) { return !R.forMetalBuild(a); }));
  }

  if (altStatus) {
    var statusKeys = R.ALT_STATUSES.filter(function (s) {
      return alternatives.some(function (a) { return altStatusOf(a) === s; });
    });
    altStatus.innerHTML = '<option value="All">All fit statuses</option>' + statusKeys.map(function (s) {
      return '<option value="' + s + '">' + s + '</option>';
    }).join("");
    altStatus.hidden = statusKeys.length < 2;
  }

  if (altMaker) {
    var makers = [];
    alternatives.forEach(function (a) {
      if (a.brand && makers.indexOf(a.brand) === -1) makers.push(a.brand);
    });
    makers.sort(function (a, b) { return R.normalize(a).localeCompare(R.normalize(b), "en"); });
    altMaker.innerHTML = '<option value="All">All makers</option>' + makers.map(function (m) {
      return '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>';
    }).join("") + (alternatives.some(function (a) { return !a.brand; })
      ? '<option value="' + NO_MAKER + '">Maker unknown</option>' : '');
    altMaker.hidden = makers.length < 1;
  }

  [[altFigure, "figure"], [altFor, "madeFor"], [altStatus, "status"], [altMaker, "maker"], [altSort, "sort"], [altGroup, "group"]].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener("change", function () {
      altState[pair[1]] = pair[0].value;
      renderAlternatives();
      syncUrl();
    });
  });

  if (altSearch) {
    altSearch.addEventListener("input", function () {
      altState.query = altSearch.value.trim();
      renderAlternatives();
      syncUrl();
    });
  }

  // ---------- ADDRESS ----------
  // Search and filters live in the address, so a filtered list can be shared:
  //   metal-build/?series=&type=&manual=&origin=&sort=&q=
  //   mb-alternatives/?cat=&status=&for=metal-build|kit&figure=&maker=&sort=&group=type|brand|figure&q=&part=
  // push: true adds a step for the Back button. Used when a part is opened;
  // filters and typing only update the current address.
  function syncUrl(push) {
    if (!history || !history.replaceState) return;
    var params = new URLSearchParams();
    if (PAGE === "metal-build") {
      if (manualsState.series !== "All") params.set("series", manualsState.series);
      if (manualsState.type !== "All") params.set("type", manualsState.type);
      if (manualsState.manual !== "any") params.set("manual", manualsState.manual);
      if (manualsState.origin !== "any") params.set("origin", manualsState.origin);
      if (manualsState.sort !== "newest") params.set("sort", manualsState.sort);
      if (manualsState.query) params.set("q", manualsState.query);
    } else if (PAGE === "mb-alternatives") {
      if (altState.category !== "All") params.set("cat", altState.category);
      if (altState.status !== "All") params.set("status", altState.status);
      if (altState.madeFor !== "all") params.set("for", altState.madeFor);
      if (altState.figure !== "All") params.set("figure", altState.figure);
      if (altState.maker !== "All") params.set("maker", altState.maker);
      if (altState.sort !== "default") params.set("sort", altState.sort);
      if (altState.group !== "none") params.set("group", altState.group);
      if (altState.query) params.set("q", altState.query);
      if (altState.part) params.set("part", altState.part);
    } else {
      return;
    }
    var query = params.toString();
    var url = location.pathname + (query ? "?" + query : "");
    if (url === location.pathname + location.search) return;
    // Safari throws when the address changes too often, for example while typing.
    try { history[push ? "pushState" : "replaceState"](push ? { part: true } : history.state, "", url); } catch (e) { /* keep the old address */ }
  }

  // Both Clear all and the empty state reset just the search and filters.
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-clear]");
    if (!btn) return;
    if (btn.getAttribute("data-clear") === "manuals") {
      showManuals();
      if (manualsSearch) manualsSearch.focus();
    } else {
      showAlternatives();
      if (altSearch) altSearch.focus();
    }
    syncUrl();
    showListStart();
  });

  // ---------- HOME ----------
  var homeNewest = document.getElementById("home-newest");
  var homeAlts = document.getElementById("home-alts");

  function renderHome() {
    if (document.getElementById("schedule")) {
      var next = R.shippingSchedule(manuals, TODAY);
      var seen = new Set();
      var preview = next.filter(function (event) {
        if (seen.has(event.figure)) return false;
        seen.add(event.figure);
        return true;
      }).slice(0, 4);
      var toggle = document.getElementById("schedule-toggle");
      document.getElementById("schedule").hidden = !next.length;
      toggle.hidden = next.length === preview.length;
      function showDates(expanded) {
        toggle.setAttribute("aria-expanded", String(expanded));
        toggle.textContent = expanded ? "Show fewer" : "All " + next.length + " dates";
        document.getElementById("coming").innerHTML = (expanded ? next : preview).map(function (event) {
          var m = event.figure;
          return '<a href="' + R.manualUrl(m.name, {}) + '"><img src="' + escapeHtml(R.thumbUrl(m.image)) +
            '" width="74" height="74" alt=""><span><time datetime="' + event.release + '">' +
            R.releaseLabel(event.release) + '</time>' + escapeHtml(m.name) +
            (event.item ? '<small>Later shipment · #' + event.item + '</small>' : '') + '</span></a>';
        }).join("");
      }
      toggle.onclick = function () { showDates(toggle.getAttribute("aria-expanded") !== "true"); };
      showDates(toggle.getAttribute("aria-expanded") === "true");
    }
    if (homeNewest) {
      // Only show instructions for the release itself.
      var released = manuals.filter(function (m) {
        return R.hasManual(m) && R.releaseKey(m.release) && !R.isFuture(m.release, TODAY);
      });
      if (released.length) {
        homeNewest.innerHTML = R.sortManuals(released, "newest").slice(0, 4).map(manualCard).join("");
        document.getElementById("home-newest-section").removeAttribute("hidden");
      }
    }
    if (homeAlts && alternatives.length) {
      // The ones checked most recently, which is also the ones added last.
      var recent = alternatives.map(function (a, i) { return { a: a, i: i }; }).sort(function (x, y) {
        var dx = x.a.priceSeen || "", dy = y.a.priceSeen || "";
        return dx === dy ? y.i - x.i : (dx < dy ? 1 : -1);
      }).slice(0, 4).map(function (x) { return altCard(x.a); });
      homeAlts.innerHTML = recent.join("");
      document.getElementById("home-alts-section").removeAttribute("hidden");
    }
  }

  // The numbers on Home come from the data, so they cannot go stale.
  document.querySelectorAll("[data-stat]").forEach(function (el) {
    var stat = el.getAttribute("data-stat");
    if (stat === "archive") {
      el.textContent = "All " + manuals.length + " releases";
    } else if (stat === "panel-manuals" && manuals.length) {
      el.textContent = plural(manuals.filter(R.hasManual).length, "release");
    } else if (stat.indexOf("panel-") === 0) {
      var inGroup = alternatives.filter(function (a) { return a.category === stat.slice(6); }).length;
      if (inGroup) el.textContent = plural(inGroup, "item");
    } else if (stat === "alts" && alternatives.length) {
      el.textContent = "See all " + alternatives.length + " →";
    }
  });

  // ---------- ONE RELEASE ----------
  // The page arrives complete. This adds what depends on the reader: whether
  // the release is out yet, and prices in their currency.
  var releaseInfo = document.getElementById("release-info");
  var references = releaseInfo && JSON.parse(releaseInfo.dataset.manualSources || "[]");
  var releaseMore = document.getElementById("release-more");
  var release = PAGE === "release" && manuals.filter(function (m) { return R.slug(m.name) === html.getAttribute("data-release"); })[0];

  // A release reached from a catalog links back to the same search and card.
  if (release && document.referrer) {
    var from = new URL(document.referrer);
    var back = document.getElementById("back-to-catalog");
    var source = [new URL("../", location.href), new URL("../../mb-alternatives/", location.href)].find(function (url) {
      return from.origin === url.origin && from.pathname === url.pathname;
    });
    if (source && from.search) {
      source.search = from.search;
      if (!source.searchParams.has("part")) source.hash = R.saveKey(release.name, false);
      back.href = source.href;
      back.textContent = "Back to results";
    }
  }

  function renderRelease() {
    if (!release || !releaseInfo || !releaseMore) return;
    var ctx = { root: ROOT, today: TODAY, altLinks: manualAltLinks, seriesNames: seriesNames, money: money(), manuals: manuals, alternatives: alternatives };
    ctx.references = references;
    if (releaseInfo.dataset.launchDate) {
      ctx.launch = { date: releaseInfo.dataset.launchDate, yen: Number(releaseInfo.dataset.launchYen) };
    }
    releaseInfo.innerHTML = R.releaseInfoHtml(release, ctx);
    releaseMore.innerHTML = R.releaseMoreHtml(release, ctx);
  }

  // ---------- PRICES ----------
  // Everything that shows a price, redrawn when the currency or the rates change.
  function renderPrices() {
    renderRateNotes();
    if (drawOutlook) drawOutlook();
    renderManuals();
    renderAlternatives();
    renderHome();
    renderRelease();
    if (currentPanel === "saved") renderSaved();
    else if (!tools) syncBookmarks();
    if (detail && detail.classList.contains("is-open") && altByName[altState.part]) {
      var priceBox = detailBody.querySelector(".detail-price-box");
      if (priceBox) priceBox.outerHTML = detailPriceHtml(altByName[altState.part]);
    }
  }

  // ---------- IMAGE ZOOM MODAL ----------
  var modal = document.getElementById("modal");
  var modalImg = document.getElementById("modal-img");
  var modalClose = document.getElementById("modal-close");
  var modalFull = document.getElementById("modal-full");
  var modalTrigger = null;

  function openZoom(src, alt, trigger) {
    if (!modal || !modalImg) return;
    modalImg.src = R.largeUrl(src);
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
    if (!(detail && detail.classList.contains("is-open"))) document.body.style.overflow = "";
    if (modalTrigger && typeof modalTrigger.focus === "function") modalTrigger.focus();
    modalTrigger = null;
  }

  document.addEventListener("click", function (e) {
    var zoomTrigger = e.target.closest("[data-zoom]");
    if (zoomTrigger) {
      var src = zoomTrigger.getAttribute("data-zoom");
      openZoom(src, zoomTrigger.getAttribute("data-zoom-name"), zoomTrigger);
    }
  });
  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target === modalClose) closeZoom();
    });
  }

  // ---------- DETAIL DIALOG ----------
  var detail = document.getElementById("detail");
  var detailTitle = document.getElementById("detail-title");
  var detailBody = document.getElementById("detail-body");
  var detailCloseBtn = document.getElementById("detail-close");
  var detailTrigger = null;

  // The shop's own price and the day it was seen always stay on show here,
  // whatever currency the cards are in.
  function detailPriceHtml(alt) {
    var price = R.altPrice(alt, money());
    if (!price) return '<div class="detail-price-box"><p class="detail-price-note">No price noted yet. The listing has it.</p></div>';
    var where = alt.vendor ? " on " + escapeHtml(alt.vendor) : "";
    var seen = R.dayLabel(alt.priceSeen);
    var note = (price.converted ? "Listed at " + escapeHtml(price.original) : "Listed") + where + (seen ? ", " + seen : "") + ". ";
    if (price.converted) {
      note += "Converted at " + (rates.source === "saved" ? "a saved rate from " : "the rate of ") +
        (R.dayLabel(rates.date) || "an unknown date") + ". ";
    }
    return '<div class="detail-price-box">' +
      '<span class="detail-price">' + escapeHtml(price.text) + '</span>' +
      '<p class="detail-price-note">' + note + '</p>' +
    '</div>';
  }

  function renderDetail(alt) {
    detailTitle.textContent = alt.name;
    var previousSave = detail.querySelector(".detail-header .save-btn");
    if (previousSave) previousSave.remove();
    detailTitle.insertAdjacentHTML("afterend", R.saveButtonHtml(alt.name, true));

    var galleryImages = [];
    if (alt.image) galleryImages.push(alt.image);
    if (alt.gallery && alt.gallery.length) {
      alt.gallery.forEach(function (g) {
        if (galleryImages.indexOf(g) === -1) galleryImages.push(g);
      });
    }
    galleryImages = galleryImages.map(function (g) { return R.asset(ROOT, g); });

    var main = galleryImages.length
      ? '<button type="button" class="detail-gallery-main" id="detail-zoom" data-zoom="' + escapeHtml(galleryImages[0]) + '" data-zoom-name="' + escapeHtml(alt.name) + '" aria-label="Zoom photo of ' + escapeHtml(alt.name) + '"><img id="detail-main-img" src="' + escapeHtml(R.thumbUrl(galleryImages[0])) + '" data-full="' + escapeHtml(galleryImages[0]) + '" alt="' + escapeHtml(alt.name) + '"><span class="zoom-btn" aria-hidden="true">' + R.ICON_ZOOM + '<span>Zoom</span></span></button>'
      : '<div class="detail-gallery-main no-image">' + escapeHtml(alt.category || "No image") + '</div>';

    var thumbs = galleryImages.length > 1
      ? '<div class="detail-thumbs">' + galleryImages.map(function (src, i) {
          return '<button type="button" class="detail-thumb' + (i === 0 ? " is-active" : "") + '" data-thumb="' + escapeHtml(R.thumbUrl(src)) + '" data-thumb-full="' + escapeHtml(src) + '" aria-label="Show image ' + (i + 1) + '"><img loading="lazy" decoding="async" src="' + escapeHtml(R.thumbUrl(src)) + '" data-full="' + escapeHtml(src) + '" alt=""></button>';
        }).join("") + '</div>'
      : "";

    // Until someone has tried it, a part is only intended for a figure.
    function chips(title, list) {
      return list.length ? '<div class="detail-section"><h3>' + title + '</h3><div class="detail-chips">' + list.join("") + '</div></div>' : "";
    }
    var fits = (alt.fits || []).map(function (f) { return '<span class="tag">' + escapeHtml(f) + '</span>'; });
    var releases = (alt.compatibleWith || []).map(function (n) {
      return '<a class="tag link" href="' + escapeHtml(R.manualUrl(n, { root: ROOT })) + '">' + escapeHtml(n) + '</a>';
    });
    var aim = R.fitConfirmed(alt) ? "Fits" : "Intended for";
    var fitsHtml = R.relatedLabel(alt) === aim
      ? chips(aim, fits.concat(releases))
      : chips(aim, fits) + chips(R.relatedLabel(alt), releases);

    var vk = R.vendorFromUrl(alt.url);
    var vendorText = alt.vendor ? alt.vendor : R.vendorLabel(vk);

    var actions = '<div class="detail-actions">';
    if (alt.url) {
      actions +=
        '<a class="link-btn primary" href="' + escapeHtml(alt.url) + '" target="_blank" rel="noopener noreferrer nofollow">' +
          R.VENDOR_ICONS[vk] +
          '<span>See it on ' + escapeHtml(vendorText) + '</span>' + R.ICON_OPEN +
        '</a>';
    } else if (alt.vendor) {
      actions += '<p class="listing-gone">The ' + escapeHtml(alt.vendor) + ' listing is gone.</p>';
    }
    if (alt.sourceUrl) {
      actions +=
        '<a class="link-btn" href="' + escapeHtml(alt.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' +
          '<svg class="vendor-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7"/><path d="M10 14L21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>' +
          '<span>' + escapeHtml(alt.sourceLabel || "Source") + '</span>' +
        '</a>';
    }
    actions += '</div>';

    var facts = [
      { k: "Maker", v: alt.brand || "Not stated on the listing", site: brands.filter(function (b) { return b.name === alt.brand && b.site; })[0] },
      { k: "Product code", v: alt.code || "Not stated" },
      { k: "Figure", v: (alt.figures || []).join(", ") || "Not stated" },
      { k: "Kind", v: R.categoryLabel(alt.category) },
      { k: "Sold for", v: R.madeForLabel(alt) }
    ];
    if (alt.assembly) facts.push({ k: "Assembly", v: alt.assembly });
    facts.push({ k: "Status", v: altStatusOf(alt) });
    var factsHtml = '<div class="detail-section"><h3>At a glance</h3><dl class="detail-facts">' +
      facts.map(function (f) {
        return '<dt>' + escapeHtml(f.k) + '</dt><dd>' + escapeHtml(f.v) + (f.site ? R.siteLink(f.site) : "") + '</dd>';
      }).join("") + '</dl></div>';

    var warning = "";
    if (altStatusOf(alt) === R.KIT_STATUS) {
      warning = '<p class="detail-warning">' + "Compatibility not confirmed. This is sold for 1/100 kits, and nobody has confirmed that it fits a Metal Build." + '</p>';
    } else if (altStatusOf(alt) === "Unverified") {
      warning = '<p class="detail-warning">' + "Nobody has confirmed this fits yet. Check the listing and the photos before you buy." + '</p>';
    }

    detailBody.innerHTML =
      '<div class="detail-gallery">' + main + thumbs + '</div>' +
      '<div class="detail-info">' +
        '<div class="detail-meta">' +
          (alt.category ? '<span class="tag">' + escapeHtml(R.categoryLabel(alt.category)) + '</span>' : '') +
          R.statusBadge(alt) +
          (alt.brand ? '<span class="detail-vendor">by ' + escapeHtml(alt.brand) + '</span>' : '') +
        '</div>' +
        detailPriceHtml(alt) +
        warning +
        actions +
        (alt.description ? '<p class="detail-description">' + escapeHtml(alt.description) + '</p>' :
          (alt.notes ? '<p class="detail-description">' + escapeHtml(alt.notes) + '</p>' : '')) +
        factsHtml +
        fitsHtml +
        '<p class="detail-tell">Tried it? <a href="https://www.instagram.com/mechenable/" target="_blank" rel="noopener noreferrer">Tell me how it fits</a>.</p>' +
      '</div>';
  }

  function openDetail(name, trigger, push) {
    var alt = altByName[name];
    if (!alt || !detail) return;
    altState.part = name;
    renderDetail(alt);
    syncBookmarks();
    detail.removeAttribute("hidden");
    detail.classList.add("is-open");
    detailBody.scrollTop = 0;
    document.body.style.overflow = "hidden";
    detailTrigger = trigger || document.activeElement;
    syncUrl(push);
    setTimeout(function () { if (detailCloseBtn) detailCloseBtn.focus(); }, 20);
  }
  // Closing a part that was opened from the list is the same as going Back.
  function dismissDetail() {
    if (history.state && history.state.part) history.back(); else closeDetail();
  }
  function closeDetail() {
    if (!detail) return;
    detail.classList.remove("is-open");
    detail.setAttribute("hidden", "");
    document.body.style.overflow = "";
    altState.part = "";
    syncUrl();
    // The list may have been redrawn while the dialog was open.
    if (detailTrigger && !document.contains(detailTrigger)) {
      detailTrigger = altGrid && Array.prototype.filter.call(altGrid.querySelectorAll(".card-link"), function (l) {
        return l.getAttribute("data-part") === detailTrigger.getAttribute("data-part");
      })[0];
    }
    if (detailTrigger && typeof detailTrigger.focus === "function") detailTrigger.focus({ preventScroll: true });
    detailTrigger = null;
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-detail-dismiss]")) { dismissDetail(); return; }

    var thumb = e.target.closest("[data-thumb]");
    if (thumb) {
      var src = thumb.getAttribute("data-thumb");
      var mainImg = document.getElementById("detail-main-img");
      if (mainImg) {
        mainImg.setAttribute("data-full", thumb.getAttribute("data-thumb-full") || src);
        mainImg.src = src;
        document.getElementById("detail-zoom").setAttribute("data-zoom", thumb.getAttribute("data-thumb-full") || src);
      }
      detailBody.querySelectorAll(".detail-thumb").forEach(function (t) {
        t.classList.toggle("is-active", t === thumb);
      });
      return;
    }

    // A part's name is a real link to mb-alternatives/?part=... On that page
    // it opens the dialog in place. A modified click still opens a new tab.
    var partLink = e.target.closest("a[data-part]");
    if (partLink && PAGE === "mb-alternatives" && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      openDetail(partLink.getAttribute("data-part"), partLink.closest(".preview") ? altSearch : partLink, true);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (modal && modal.classList.contains("is-open")) { closeZoom(); return; }
      if (detail && detail.classList.contains("is-open")) { dismissDetail(); return; }
    }
    if (e.key === "Tab") {
      if (modal && modal.classList.contains("is-open")) {
        trapFocus(modal, e);
      } else if (detail && detail.classList.contains("is-open")) {
        var panel = detail.querySelector(".detail-panel");
        if (panel) trapFocus(panel, e);
      }
    }
  });

  // ---------- MISSING IMAGES ----------
  // Image errors do not bubble, so this listens on the way down. A thumbnail
  // that is not there yet falls back to the full image, then to a placeholder.
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG") return;
    var full = img.getAttribute("data-full");
    if (full) {
      img.removeAttribute("data-full");
      if (img.getAttribute("src") !== full) { img.src = full; return; }
    }
    // One more try a moment later, so a dropped connection is not reported
    // as a photo that does not exist.
    if (!img.hasAttribute("data-retried") && img.getAttribute("src")) {
      var again = img.getAttribute("src");
      img.setAttribute("data-retried", "");
      setTimeout(function () {
        img.src = again + (again.indexOf("?") === -1 ? "?" : "&") + "retry=1";
      }, 1500);
      return;
    }
    var holder = img.closest(".card-media, .release-photo, .detail-gallery-main, .detail-thumb");
    if (!holder) return;
    if (holder.classList.contains("detail-thumb")) { holder.hidden = true; return; }
    holder.classList.add("no-image");
    holder.removeAttribute("data-zoom");
    if (holder.tagName === "BUTTON") { holder.disabled = true; holder.removeAttribute("aria-label"); }
    holder.textContent = "No photo yet";
  }, true);

  // ---------- SEARCH PREVIEW ----------
  // Up to six results under any of the three search boxes, manuals and parts
  // apart. Focus stays in the box: arrows move, Enter opens, Esc closes.
  var PREVIEW_MAX = 6;
  [document.getElementById("home-search-input"), manualsSearch, altSearch].forEach(function (input) {
    if (!input) return;
    var holder = input.closest(".search").parentNode;
    var list = document.createElement("div"), say = document.createElement("div");
    var at = -1;
    list.className = "preview";
    list.id = "search-preview";
    list.hidden = true;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Search results");
    say.className = "sr-only";
    say.setAttribute("role", "status");
    holder.classList.add("has-preview");
    holder.appendChild(list);
    holder.appendChild(say);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");

    function options() { return list.querySelectorAll("[role=option]"); }
    function close() {
      list.hidden = true;
      at = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function move(to) {
      var all = options();
      if (!all.length) return;
      at = (to + all.length) % all.length;
      all.forEach(function (o, i) { o.setAttribute("aria-selected", i === at ? "true" : "false"); });
      input.setAttribute("aria-activedescendant", all[at].id);
      all[at].scrollIntoView({ block: "nearest" });
    }
    function row(href, item, line, badge, part) {
      return '<a role="option" aria-selected="false" tabindex="-1" class="preview-row" href="' + escapeHtml(href) + '"' + (part ? ' data-part="' + escapeHtml(item.name) + '"' : '') + '>' +
        (item.image ? '<img src="' + escapeHtml(R.thumbUrl(R.asset(ROOT, item.image))) + '" alt="" width="48" height="48" decoding="async">' : '<span class="preview-blank"></span>') +
        '<span class="preview-text"><strong>' + escapeHtml(item.name) + '</strong><span>' + escapeHtml(line) + '</span></span>' + badge + '</a>';
    }
    function group(title, total, rows) {
      return rows.length ? '<div role="group" aria-label="' + title + '"><div class="preview-head" aria-hidden="true">' + title + ' <span>' + total + '</span></div>' + rows.join("") + '</div>' : "";
    }
    // Names that hold the words come before entries that only mention them.
    function ranked(items, query) {
      return items.filter(function (x) { return matches(x.name, query); }).concat(items.filter(function (x) { return !matches(x.name, query); }));
    }
    function draw() {
      var query = input.value.trim();
      if (!query) { close(); say.textContent = ""; return; }
      var found = catalogMatches(query), m = found.manuals.length, p = found.parts.length;
      var showM = Math.min(m, Math.max(PREVIEW_MAX / 2, PREVIEW_MAX - p)), showP = Math.min(p, PREVIEW_MAX - showM);
      var best = p > 0 && (!m || PAGE === "mb-alternatives") ? "parts" : "manuals";
      var sameList = (best === "parts" && altGrid) || (best === "manuals" && manualsGrid);
      var allUrl = sameList ? location.pathname + location.search : listUrl(best, query);
      list.innerHTML = m + p
        ? (found.close ? '<p class="preview-note">No exact match. These are close.</p>' : '') +
          group("Releases", m, ranked(R.sortManuals(found.manuals, "newest"), query).slice(0, showM).map(function (x) {
            return row(R.manualUrl(x.name, { root: ROOT }), x, [x.type, seriesNames[x.series] || x.series].join(" · "), R.manualBadge(x, TODAY));
          })) +
          group("Parts", p, ranked(found.parts, query).slice(0, showP).map(function (x) {
            return row(R.partUrl(x.name, { root: ROOT }), x, [R.categoryLabel(x.category), x.brand].filter(Boolean).join(" · "), R.statusBadge(x), true);
          })) +
          '<a role="option" aria-selected="false" tabindex="-1" class="preview-all" href="' + escapeHtml(allUrl) + '">Show ' + (best === "parts" ? plural(p, "part") : plural(m, "release")) + '</a>'
        : '<p class="preview-note">Nothing for “' + escapeHtml(query) + '”. Try a figure, a series or a maker.</p><div class="preview-try">' +
          TRY.map(function (w) { return '<button type="button" role="option" aria-selected="false" tabindex="-1" class="chip" data-try="' + w + '">' + w + '</button>'; }).join("") + '</div>';
      options().forEach(function (o, i) { o.id = "search-option-" + i; });
      say.textContent = m + p ? plural(m, "release") + ", " + plural(p, "part") : "No results";
      at = -1;
      input.removeAttribute("aria-activedescendant");
      list.hidden = false;
      list.scrollTop = 0;
      input.setAttribute("aria-expanded", "true");
    }
    input.addEventListener("input", draw);
    input.addEventListener("click", function () { if (list.hidden) draw(); });
    input.addEventListener("blur", close);
    // Keep the focus in the box while a result is pressed.
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) {
      var word = e.target.closest("[data-try]");
      if (word) {
        input.value = word.getAttribute("data-try");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (!e.target.closest("a") || e.metaKey || e.ctrlKey || e.shiftKey) return;
      // On a list page the results are already behind the preview.
      var all = e.target.closest(".preview-all");
      if (all && all.pathname === location.pathname) { e.preventDefault(); input.blur(); }
      close();
    });
    input.addEventListener("keydown", function (e) {
      if (e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (list.hidden) draw();
        if (!list.hidden) move(e.key === "ArrowDown" ? at + 1 : at < 0 ? -1 : at - 1);
      } else if (e.key === "Escape" && !list.hidden) {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === "Enter") {
        if (!list.hidden && at >= 0) { e.preventDefault(); options()[at].click(); } else if (PAGE !== "home") close();
      }
    });
    // Prefer releases on Home unless only parts match.
    if (input.form) input.form.addEventListener("submit", function (e) {
      var query = input.value.trim();
      if (!query) return;
      e.preventDefault();
      var found = searchAll(query);
      location.href = listUrl(found.parts.length && !found.manuals.length ? "parts" : "manuals", query);
    });
  });

  // ---------- CATALOG CONTROLS ----------
  var tools = document.querySelector(".list-tools");
  var layoutKey = "mechenable.layout";
  var compact = window.matchMedia("(max-width: 760px)");
  var toolsBar, toolsMenus, primaryFilter, resultsTools, toolsToggle, activeFilters;
  var filterControls = PAGE === "metal-build" ? [manualsSeries, manualsType, manualsOrigin] : [altFigure, altFor, altMaker, altStatus];

  function openTools(open) {
    tools.classList.toggle("is-open", open);
    toolsToggle.setAttribute("aria-expanded", String(open));
  }

  function updateFilters() {
    var active = filterControls.filter(function (select) { return select.selectedIndex > 0; });
    var hiddenCount = active.filter(function (select) { return toolsMenus.contains(select); }).length;
    var count = toolsToggle.querySelector(".filter-n");
    count.textContent = hiddenCount;
    count.hidden = !hiddenCount;
    var search = manualsSearch || altSearch;
    var quickSet = manualsGrid ? manualsState.manual !== "any" : altState.category !== "All";
    document.querySelector(".results-bar [data-clear]").hidden = !active.length && !search.value && !quickSet;
    activeFilters.innerHTML = active.map(function (select) {
      var text = escapeHtml(select.selectedOptions[0].textContent.replace(/ \(\d+\)$/, ""));
      return '<button class="chip" type="button" data-remove="' + select.id + '" aria-label="Remove ' + text + '">' + text + ' <span aria-hidden="true">×</span></button>';
    }).join("");
  }

  // Keep the chosen value and the same event listeners at both sizes.
  function fitTools() {
    if (compact.matches) {
      toolsMenus.prepend(primaryFilter);
      toolsMenus.appendChild(resultsTools);
    } else {
      toolsBar.insertBefore(primaryFilter, toolsToggle);
      toolsBar.insertBefore(resultsTools, toolsMenus);
    }
    updateFilters();
  }

  function showListStart() {
    var offset = tools.parentElement.getBoundingClientRect().top - document.querySelector(".nav").offsetHeight;
    if (offset < -1) window.scrollBy(0, offset);
  }

  function setView(view) {
    var list = view === "list";
    document.querySelector(".catalog").classList.toggle("list-view", list);
    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String((btn.dataset.view === "list") === list));
    });
  }

  if (tools) {
    toolsBar = tools.querySelector(".controls");
    toolsMenus = tools.querySelector(".selects");
    toolsToggle = tools.querySelector("[data-filter-toggle]");
    primaryFilter = tools.querySelector(".primary-filter");
    resultsTools = tools.querySelector(".results-tools");
    activeFilters = document.getElementById("applied-filters");
    fitTools();
    compact.addEventListener("change", fitTools);
    setView(store(layoutKey));
    toolsToggle.addEventListener("click", function () {
      openTools(!tools.classList.contains("is-open"));
    });
    // Keep an expanded phone menu from covering the catalog or search preview.
    toolsBar.querySelector("input").addEventListener("focus", function () {
      if (compact.matches) openTools(false);
    });
    activeFilters.addEventListener("click", function (e) {
      var remove = e.target.closest("[data-remove]");
      if (!remove) return;
      var select = document.getElementById(remove.dataset.remove);
      select.selectedIndex = 0;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      (activeFilters.querySelector("button") || toolsToggle).focus();
    });
    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setView(btn.dataset.view);
        store(layoutKey, btn.dataset.view);
      });
    });
    tools.addEventListener("input", function (e) {
      if (e.target.type === "search") showListStart();
    });
    tools.addEventListener("change", function (e) {
      if (e.target.tagName === "SELECT" && !e.target.hasAttribute("data-currency")) showListStart();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && tools.classList.contains("is-open") && tools.contains(document.activeElement)) {
        openTools(false);
        toolsToggle.focus();
      }
    });
  }

  // ---------- START ----------
  // The generated pages arrive with the full list already in the HTML. This
  // redraws it with today's dates, the reader's currency and any filters in
  // the address. Anything unknown in the address falls back to "all".
  renderRateNotes();
  function applyUrl(first) {
    var params = new URLSearchParams(location.search);
    if (PAGE === "metal-build") {
      showManuals({
        series: params.get("series"), type: params.get("type"), manual: params.get("manual"), origin: params.get("origin"),
        sort: params.get("sort"), query: params.get("q")
      });
    } else if (PAGE === "mb-alternatives") {
      showAlternatives({
        category: params.get("cat") || params.get("category"), group: params.get("group"), status: params.get("status"), madeFor: params.get("for"),
        figure: params.get("figure"), maker: params.get("maker"), sort: params.get("sort"), query: params.get("q")
      });
      var wanted = params.get("part");
      if (wanted && Object.hasOwn(altByName, wanted)) {
        var link = Array.prototype.filter.call(altGrid.querySelectorAll(".card-link"), function (l) {
          return l.getAttribute("data-part") === wanted;
        })[0];
        if (link && first) link.scrollIntoView({ block: "center" });
        openDetail(wanted, link || null);
      } else if (detail && detail.classList.contains("is-open")) {
        closeDetail();
      }
    } else if (first) {
      renderHome();
      renderRelease();
    }
  }
  applyUrl(true);
  if (PAGE === "home") openFromHash();
  if (!tools && currentPanel !== "saved") syncBookmarks();
  if (PAGE !== "home") window.addEventListener("popstate", function () { applyUrl(false); });

  // Jumping to a year from the chart or a release opens that year's lineup.
  if (PAGE === "history") {
    var showLineup = function () {
      var hash = location.hash;
      if (!/^#year-\d{4}$/.test(hash)) return;
      var lineup = document.querySelector(hash + " .line-releases");
      if (lineup) lineup.open = true;
    };
    showLineup();
    window.addEventListener("hashchange", showLineup);
  }

  // The redraw replaced the element a "#m-..." link pointed at. Go there again.
  if (location.hash.length > 1 && PAGE !== "home") {
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }

  // ---------- RELEASE PRICE HISTORY ----------
  document.querySelectorAll(".history-plot").forEach(function (plot) {
    var tip = document.createElement("span"), active;
    tip.className = "plot-readout";
    tip.hidden = true;
    plot.appendChild(tip);
    var dots = Array.from(plot.querySelectorAll(".plot-dot"), function (dot) {
      var title = dot.querySelector("title");
      title.remove();
      return { node: dot, label: title.textContent, x: parseFloat(dot.getAttribute("cx")) / 100,
        y: parseFloat(dot.getAttribute("cy")) / 100 };
    });
    function highlight(point) {
      if (active === point) return;
      if (active) active.node.classList.remove("is-active");
      active = point;
      tip.hidden = !point;
      if (!point) return;
      point.node.classList.add("is-active");
      tip.textContent = point.label;
      tip.classList.toggle("at-bottom", point.y < 0.5);
    }
    function inspect(e) {
      var box = plot.getBoundingClientRect(), nearest, radius = e.pointerType === "mouse" ? 15 : 28;
      dots.forEach(function (dot) {
        var distance = Math.hypot(box.left + dot.x * box.width - e.clientX, box.top + dot.y * box.height - e.clientY);
        if (distance < radius) {
          nearest = dot;
          radius = distance;
        }
      });
      highlight(nearest);
    }
    plot.addEventListener("pointerdown", inspect);
    plot.addEventListener("pointermove", inspect);
    plot.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") highlight(); });
    document.addEventListener("pointerdown", function (e) { if (!plot.contains(e.target)) highlight(); });
  });
  var chartRange = document.querySelector(".plot-range");
  if (chartRange) chartRange.addEventListener("click", function (e) {
    var selected = e.target.closest("[data-show]");
    if (!selected) return;
    chartRange.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(selected === b));
    });
    document.querySelectorAll(".history-plot").forEach(function (plot) {
      plot.hidden = plot.dataset.range !== selected.dataset.show;
    });
    ["archive", "reissue", "sale", "oldbid", "buyback"].forEach(function (kind) {
      var key = document.querySelector(".key-" + kind);
      if (key) key.hidden = !document.querySelector(".history-plot:not([hidden]) .is-" + kind);
    });
  });
  var historyYear = document.querySelector(".history-details select");
  if (historyYear) {
    historyYear.addEventListener("change", function () {
      document.querySelectorAll(".history-details [data-year]").forEach(function (row) {
        row.hidden = !!historyYear.value && historyYear.value !== row.dataset.year;
      });
      document.querySelector(".history-details .history-scroll").scrollTop = 0;
    });
    var requestedYear = new URLSearchParams(location.search).get("year");
    if (requestedYear && Array.from(historyYear.options).some(function (o) { return o.value === requestedYear; })) {
      historyYear.value = requestedYear;
      historyYear.closest("details").open = true;
      historyYear.dispatchEvent(new Event("change"));
    }
  }

  // ---------- INSIGHTS ----------
  var calc = document.getElementById("outlook");
  var drawOutlook;
  if (calc) (function () {
    var data = JSON.parse(calc.getAttribute("data-model"));
    var result = calc.querySelector("[data-result]");
    var fields = calc.elements, figure, presets;
    var customShipping = false;
    var kind = document.getElementById("quote-kind");
    var order = document.getElementById("series-sort");
    var scenarioRows = document.getElementById("scenario-rows");
    var scenarioCaption = document.querySelector("[data-scenario-caption]");
    var preview = calc.querySelector("[data-preview]");
    var historyKind = document.getElementById("history-kind");
    function showHistory() {
      document.querySelectorAll("[data-period]").forEach(function (panel) {
        panel.hidden = panel.dataset.period !== historyKind.value;
      });
    }
    historyKind.addEventListener("change", showHistory);
    showHistory();

    // Build the item-level sale table only when opened. Never infer a sale
    // date from the posting date, or convert an old sale at today's rate.
    var browser = document.getElementById("sales");
    document.querySelector('.insight-nav a[href="#sales"]').addEventListener("click", function () {
      browser.open = true;
    });
    browser.addEventListener("toggle", function initSales() {
      if (!browser.open) return;
      browser.removeEventListener("toggle", initSales);
      var archive = JSON.parse(browser.dataset.transactions);
      var search = browser.querySelector("input");
      var market = browser.querySelectorAll("select")[0], year = browser.querySelectorAll("select")[1];
      var period = new URLSearchParams(location.search).get("period");
      if (period && Array.from(year.options).some(function (o) { return o.value === period; })) year.value = period;
      var body = browser.querySelector("tbody");
      var sales = [];
      archive.records.forEach(function (r) {
        function add(key, date, id, price, condition) {
          sales.push({ item: r, key: key, date: date, id: id, price: price, condition: condition });
        }
        r.yahoo.forEach(function (s) {
          var old = s[4];
          add(old ? old.market : "yahoo", s[0], old ? old.url : s[2], R.formatMoney(s[1], "JPY"),
            old ? old.detail : archive.excluded[s[3]] || "New or unopened");
        });
        r.ebay.forEach(function (s) {
          add("ebay", s.date, s.id, (s.currency === "CAD" ? "CA$" : "US$") + s.amount.toFixed(2), s.condition === "new" ? "New" : "Used");
        });
        r.mercari.forEach(function (s) {
          add("mercari", "", s.id, R.formatMoney(s.yen, "JPY"), "New or unused");
        });
      });
      sales.sort(function (a,b) { return (a.date || "unknown").localeCompare(b.date || "unknown"); });
      function showSales() {
        var term = R.normalize(search.value).trim();
        var releases = new Set(archive.records.filter(function (r) {
          return R.matches(r.name + " " + r.series, term);
        }));
        var matches = sales.filter(function (s) {
          var inPeriod = year.value === "earlier" ? s.date && s.date < archive.cutoff :
            year.value === "before-2022" ? s.date && s.date < "2022-01-01" :
            !year.value || (s.date.slice(0,4) || "unknown") === year.value;
          return (!market.value || s.key === market.value) && inPeriod && releases.has(s.item);
        });
        var undated = matches.filter(function (s) { return !s.date; }).length;
        var note = undated < matches.length ? "Oldest first. " : "";
        if (matches.some(function (s) { return s.key === "koug"; })) note += "Kougaction selects high prices. ";
        if (matches.some(function (s) { return s.key === "koug" || s.key === "toys"; })) note += "Archived bids are excluded from estimates. ";
        if (undated) note += "Mercari prices include shipping and have no sale date.";
        else if (market.value === "ebay" || market.value === "yahoo") note += "Prices exclude separate shipping.";
        browser.querySelector("[role=status]").textContent = matches.length ?
          matches.length + (matches.length === 1 ? " sale" : " sales") + " · " + note : "No matching sales";
        body.innerHTML = matches.map(function (s) {
          var source = archive.markets[s.key];
          return '<tr><th scope="row"><a href="' + R.manualUrl(s.item.name, {root: ROOT}) + '#history">' + R.escapeHtml(s.item.name) +
            '</a><small>' + R.escapeHtml(s.item.series + " · " + s.condition) + '</small></th><td>' + (R.dayLabel(s.date) || "Undated") +
            '</td><td><a target="_blank" rel="noopener noreferrer nofollow" href="' + R.escapeHtml(source[1] + s.id) + '">' + source[0] +
            ' ↗</a></td><td>' + s.price + '</td></tr>';
        }).join("");
        browser.querySelector(".history-scroll").scrollTop = 0;
      }
      search.addEventListener("input", showSales);
      market.addEventListener("change", function () {
        if (market.value === "mercari") year.value = "unknown";
        else if (year.value === "unknown") year.value = "";
        year.disabled = market.value === "mercari";
        showSales();
      });
      year.addEventListener("change", function () {
        if (year.value === "unknown") market.value = "";
        showSales();
      });
      showSales();
    });
    if (location.hash === "#sales") {
      browser.open = true;
      browser.scrollIntoView();
    }
    var picker = document.querySelector(".history-picker");
    var rows = picker.querySelectorAll("tbody tr");
    picker.querySelector("input").addEventListener("input", function (e) {
      var query = R.normalize(e.target.value).trim();
      var shown = 0;
      rows.forEach(function (row) {
        row.hidden = !R.matches(row.cells[0].textContent, query);
        if (!row.hidden) shown++;
      });
      picker.querySelector("p").hidden = !!shown;
      picker.querySelector(".history-scroll").scrollTop = 0;
    });

    function updateTable() {
      document.getElementById("series-rows").innerHTML = R.seriesRowsHtml(data.series, kind.value, order.value, ROOT);
      document.getElementById("series-caption").textContent = kind.selectedOptions[0].text + " compared with list price by series";
    }
    kind.addEventListener("change", updateTable);
    order.addEventListener("change", updateTable);
    updateTable();

    function loadFigure() {
      figure = data.figures[fields.release.value];
      var pic = calc.querySelector("[data-pic]");
      pic.alt = figure.name;
      pic.src = ROOT + figure.image;
      calc.querySelector("[data-release-link]").href = R.manualUrl(figure.name, { root: ROOT }) + "#history";
      var series = data.series[figure.series];
      presets = { list: figure.list, launch: figure.launch !== figure.list ? figure.launch : null,
        fresh: figure.fresh, used: figure.used, sold: figure.sold, mercari: figure.mercari };
      calc.querySelector('[data-sale="mercari"]').textContent = "Mercari median (" + figure.mercariCount + ", undated)";
      function seriesButton(key, label, stats) {
        var price = R.seriesEstimate(figure.list, stats);
        presets[key] = price;
        var button = calc.querySelector('[data-sale="' + key + '"]');
        button.textContent = price ? label + " " + R.signed(stats.median) + " (" + stats.count + " figures) · " + R.formatMoney(price, "JPY") : "";
      }
      seriesButton("seriesSold", "Auctions", series.sold);
      seriesButton("seriesNew", "New ask", series.fresh);
      seriesButton("seriesUsed", "Used ask", series.used);
      var info = calc.querySelector(".peer-info");
      info.open = false;
      info.hidden = !figure.peers;
      var peers = figure.peers;
      var withinYears = peers && figure.debut >= peers.first && figure.debut <= peers.last;
      if (peers) {
        presets.peers = peers.price;
        calc.querySelector('[data-sale="peers"]').textContent = "Series estimate · " + R.formatMoney(peers.price, "JPY") +
          " (" + peers.names.length + " figures)" + (withinYears ? "" : " · Outside sample years");
        info.querySelector("[data-peer-method]").textContent = "Typical Netoff offer " +
          R.formatMoney(peers.reference, "JPY") + " × " + peers.ratio.toFixed(2) +
          ", the median auction-to-buyback ratio for the " + series.name + " figures below (" +
          peers.first + "–" + peers.last + "). Each has at least three eligible winning bids. Monthly buyback medians carry equal weight.";
        var check = series.accuracy;
        info.querySelector("[data-peer-check]").textContent = check ?
          "When we hid each figure’s own auction results, the median error was " +
          (100 * check.error).toFixed(1) + "% across " + check.n + " figures in the sample. Individual errors can be larger." : "";
        var list = info.querySelector("ul");
        list.replaceChildren();
        figure.peers.names.forEach(function (name) {
          var item = document.createElement("li"), a = document.createElement("a");
          a.href = R.manualUrl(name, { root: ROOT }) + "#history";
          a.textContent = name;
          item.appendChild(a);
          list.appendChild(item);
        });
      }
      fields.pay.value = figure.list;
      fields.sale.value = figure.sold || (withinYears && presets.peers) || figure.used || figure.list;
      var benchmark = presets.seriesSold || presets.seriesNew || presets.seriesUsed
        ? "Compare " + series.name + " resale scenarios"
        : "Series estimates need at least three comparable figures in " + series.name + ".";
      calc.querySelector("[data-benchmark]").textContent = benchmark;
      drawOutlook();
    }

    function loadSeries(preferred) {
      var key = fields.series.value;
      fields.release.replaceChildren();
      var firstQuoted, firstSold;
      data.figures.forEach(function (f, i) {
        if (f.series !== key) return;
        fields.release.add(new Option(f.name, i));
        if (firstQuoted === undefined && f.used) firstQuoted = i;
        if (firstSold === undefined && f.sold) firstSold = i;
        if (f.name === preferred) fields.release.value = i;
      });
      if (!preferred && firstSold !== undefined) fields.release.value = firstSold;
      else if (!preferred && firstQuoted !== undefined) fields.release.value = firstQuoted;
      loadFigure();
    }

    drawOutlook = function () {
      var premium = fields.sale.valueAsNumber / figure.list - 1;
      var percent = fields.sale.validity.valid ? Math.max(-99, Math.round(premium * 100)) : 0;
      fields.premium.min = Math.min(-90, percent);
      fields.premium.max = Math.max(250, percent);
      fields.premium.value = percent;
      var change = fields.sale.validity.valid ? R.signed(premium) : "—";
      fields.premium.setAttribute("aria-valuetext", change);
      calc.querySelector("[data-premium]").textContent = change;
      calc.querySelectorAll("[data-pay], [data-sale]").forEach(function (b) {
        var price = presets[b.dataset.pay || b.dataset.sale];
        b.hidden = !price;
        b.setAttribute("aria-pressed", String(price === (b.dataset.pay ? fields.pay : fields.sale).valueAsNumber));
      });
      if (!calc.checkValidity()) {
        result.innerHTML = '<p>Enter whole yen amounts. Purchase and sale must be positive. Fees can range from 0% to 99%.</p>';
        preview.textContent = "";
        scenarioCaption.textContent = "Complete the calculator to compare sale prices.";
        scenarioRows.replaceChildren();
        return;
      }
      var scenario = {
        figure: figure, history: R.manualUrl(figure.name, { root: ROOT }) + "#history",
        pay: fields.pay.valueAsNumber, sale: fields.sale.valueAsNumber,
        shipping: fields.shipping.valueAsNumber, to: fields.to.value,
        fee: fields.fee.valueAsNumber, expenses: fields.expenses.valueAsNumber
      };
      result.innerHTML = R.outlookHtml(data.model, scenario, money());
      preview.textContent = "Net result " + result.querySelector("[data-gain]").textContent;
      scenarioCaption.textContent = figure.name + " at your purchase price, with your fees, shipping and tax settings.";
      scenarioRows.innerHTML = R.scenarioRowsHtml(data.model, scenario);
    };

    fields.series.addEventListener("change", function () { loadSeries(); });
    fields.release.addEventListener("change", loadFigure);
    fields.to.addEventListener("change", function () {
      if (!customShipping) fields.shipping.value = fields.to.value ? data.model.shipping : 0;
      drawOutlook();
    });
    calc.addEventListener("input", function (e) {
      if (e.target.tagName === "SELECT") return;
      if (e.target === fields.shipping) customShipping = true;
      if (e.target === fields.premium) fields.sale.value = Math.round(figure.list * (1 + fields.premium.valueAsNumber / 100));
      drawOutlook();
    });
    calc.addEventListener("submit", function (e) { e.preventDefault(); });
    calc.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-reset")) {
        customShipping = false;
        fields.fee.value = fields.fee.defaultValue;
        fields.expenses.value = fields.shipping.value = 0;
        fields.to.value = "";
        loadFigure();
      } else if (b.dataset.pay || b.dataset.sale) {
        var input = b.dataset.pay ? fields.pay : fields.sale;
        input.value = presets[b.dataset.pay || b.dataset.sale];
        drawOutlook();
      }
    });
    var requested = new URLSearchParams(location.search).get("figure");
    var selected = requested && data.figures.find(function (f) { return R.slug(f.name) === requested; });
    if (selected) fields.series.value = selected.series;
    loadSeries(selected ? selected.name : data.initial);
  })();

  if (!ratesFresh) fetchRates(0);
})();
