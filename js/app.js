(function () {
  var R = window.MechRender;
  var manuals = window.MANUALS || [];
  var manualSources = window.MANUAL_SOURCES || [];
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
  var TODAY = R.todayKey(new Date());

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
  // Metal Build and MB Alternatives are pages of their own. Home, Resources and
  // About share the home page, so there those three swap in place.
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
    if (!opts.silent) {
      if (history && history.replaceState) {
        history.pushState(null, "", location.pathname + (name === "home" ? "" : "#" + name));
      }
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
    openFromHash();
    // popstate covers Back and Forward as well as a typed #link.
    window.addEventListener("popstate", openFromHash);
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
      return '<option value="' + code + '">Prices: ' + code + '</option>';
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
      ? "a saved rate from " + when + " (today's did not load)"
      : "the rate of " + when;
    document.querySelectorAll("[data-rate-note]").forEach(function (el) {
      if (el.getAttribute("data-rate-note") === "msrp") {
        var checked = document.querySelector(".after-tag") && window.PRICE_CHECK;
        el.textContent = "List prices are Bandai's for Japan, tax included." +
          (checked ? " Aftermarket is what shops asked on " + R.dayLabel(checked.checked) + "." : "") +
          (currency === "JPY" ? "" : " ≈ converts them at " + rate + ".");
      } else {
        el.textContent = "Prices are what I saw at the shop. ≈ is converted at " + rate +
          ". Open the listing for today's price.";
      }
    });
  }

  // ---------- SOURCES ----------
  var sourcesList = document.getElementById("sources-list");
  var sourcesBox = document.getElementById("sources");
  if (sourcesList && manualSources.length) {
    sourcesList.innerHTML = manualSources.map(function (s) {
      return (
        '<li><a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<strong>' + escapeHtml(s.label) + '</strong></a>' +
        (s.note ? ' <span>' + escapeHtml(s.note) + '</span>' : '') +
        '</li>'
      );
    }).join("");
    if (sourcesBox) sourcesBox.removeAttribute("hidden");
  }

  // ---------- SEARCH WORDS ----------
  // One search for both lists. Exact words first. Only when neither list has
  // them do synonyms, a typo or the release previews count: those name pilots
  // and other machines, and "Freedom" should not list the Justice.
  function releaseWords(m) {
    var o = m.origin || {};
    return [m.name, m.series, seriesNames[m.series], m.type, R.releaseLabel(m.release), R.STATUS_TEXT[manualStatus(m, TODAY)] || "", o.kind, o.from].join(" ");
  }
  function partWords(a) {
    return [a.name, a.code, a.brand, a.category, a.vendor, a.notes, a.description, altStatusOf(a), R.categoryLabel(a.category), R.madeForLabel(a)]
      .concat(a.figures || [], a.fits || [], a.compatibleWith || []).join(" ");
  }
  function searchAll(query) {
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
      '<button type="button" class="btn" data-clear="' + (kind === "manuals" ? "manuals" : "alternatives") + '">Clear search and filters</button></div>';
  }

  // ---------- MANUALS ----------
  var manualsGrid = document.getElementById("manuals-grid");
  var manualsCount = document.getElementById("manuals-count");
  var manualsSearch = document.getElementById("manuals-search");
  var manualsFilters = document.getElementById("manuals-filters");
  var manualsType = document.getElementById("manuals-type");
  var manualsAvailability = document.getElementById("manuals-availability");
  var manualsOrigin = document.getElementById("manuals-origin");
  var manualsSort = document.getElementById("manuals-sort");
  var manualsNote = document.getElementById("manuals-search-note");
  var manualsClear = document.getElementById("manuals-clear");
  var manualsState = { filter: "All", type: "All", manual: "any", origin: "any", sort: "newest", query: "" };

  var pdfTotal = manuals.filter(function (m) { return m.pdf; }).length;

  function statusOf(m) {
    return manualStatus(m, TODAY);
  }

  function manualCard(m) {
    return R.manualCardHtml(m, { root: ROOT, today: TODAY, seriesNames: seriesNames, money: money() });
  }

  // "not-anime", or one of the kinds in MANUAL_DESIGNS.
  function isFrom(m, origin) {
    if (!m.origin) return false;
    return origin === "not-anime" ? m.origin.inAnime === false : m.origin.kind === origin;
  }

  function manualsFiltered() {
    var s = manualsState;
    return s.filter !== "All" || s.type !== "All" || s.manual !== "any" || s.origin !== "any" || s.query !== "";
  }

  function renderManuals() {
    if (!manualsGrid) return;
    var s = manualsState;
    var pool = manuals.filter(function (m) {
      var status = statusOf(m);
      if (s.filter !== "All" && m.series !== s.filter) return false;
      if (s.type !== "All" && m.type !== s.type) return false;
      if (s.manual !== "any" && status !== s.manual) return false;
      return s.origin === "any" || isFrom(m, s.origin);
    });
    var found = searchAll(s.query);
    var filtered = pool.filter(function (m) { return found.manuals.indexOf(m) !== -1; });
    renderAlso(s.query, found, manualsNote);
    var narrowed = manualsFiltered();

    // "Manuals" only counts entries that have a PDF. The rest are releases.
    if (manualsCount) {
      var shownPdfs = filtered.filter(function (m) { return m.pdf; }).length;
      if (pdfTotal === manuals.length) {
        manualsCount.textContent = narrowed
          ? filtered.length + " of " + plural(manuals.length, "manual")
          : plural(manuals.length, "manual");
      } else {
        manualsCount.textContent = (narrowed
          ? filtered.length + " of " + plural(manuals.length, "release")
          : plural(manuals.length, "release")) + ", " + shownPdfs + " with a manual";
      }
    }
    if (manualsClear) manualsClear.hidden = !narrowed;

    if (!filtered.length) {
      manualsGrid.innerHTML = noResultsHtml("manuals", s);
      return;
    }

    manualsGrid.innerHTML = R.sortManuals(filtered, s.sort).map(manualCard).join("");
  }

  // Fills in whatever is given and resets the rest. The sort order is a
  // preference more than a filter, so it stays unless one is passed.
  function showManuals(opts) {
    opts = opts || {};
    var s = manualsState;
    s.filter = manuals.some(function (m) { return m.series === opts.series; }) ? opts.series : "All";
    s.type = manuals.some(function (m) { return m.type === opts.type; }) ? opts.type : "All";
    s.manual = manuals.some(function (m) { return statusOf(m) === opts.manual; }) ? opts.manual : "any";
    s.origin = manuals.some(function (m) { return isFrom(m, opts.origin); }) ? opts.origin : "any";
    if (opts.sort === "newest" || opts.sort === "oldest" || opts.sort === "name") s.sort = opts.sort;
    s.query = (opts.query || "").trim();
    if (manualsSearch) manualsSearch.value = s.query;
    if (manualsFilters) setFilter(manualsFilters, s.filter);
    setSelect(manualsType, s.type);
    setSelect(manualsAvailability, s.manual);
    setSelect(manualsOrigin, s.origin);
    setSelect(manualsSort, s.sort);
    renderManuals();
  }

  if (manualsFilters) {
    var seriesKeys = [];
    var seriesCounts = {};
    manuals.forEach(function (m) {
      if (!m.series) return;
      if (seriesKeys.indexOf(m.series) === -1) seriesKeys.push(m.series);
      seriesCounts[m.series] = (seriesCounts[m.series] || 0) + 1;
    });
    manualsFilters.innerHTML = '<button type="button" class="chip" data-filter="All">All</button>' +
      seriesKeys.map(function (k) {
        return '<button type="button" class="chip" data-filter="' + escapeHtml(k) + '">' + escapeHtml(seriesNames[k] || k) +
          ' <span class="chip-n">' + seriesCounts[k] + '</span></button>';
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

  if (manualsType) {
    var typeKeys = [];
    manuals.forEach(function (m) {
      if (m.type && typeKeys.indexOf(m.type) === -1) typeKeys.push(m.type);
    });
    manualsType.innerHTML = '<option value="All">Type: all</option>' + typeKeys.map(function (t) {
      return '<option value="' + escapeHtml(t) + '">Type: ' + escapeHtml(t) + '</option>';
    }).join("");
    manualsType.hidden = typeKeys.length < 2;
  }

  if (manualsOrigin) {
    var kinds = [];
    manuals.forEach(function (m) {
      if (m.origin && kinds.indexOf(m.origin.kind) === -1) kinds.push(m.origin.kind);
    });
    manualsOrigin.innerHTML = '<option value="any">Origin: any</option><option value="not-anime">Origin: not in the anime</option>' + kinds.sort().map(function (k) {
      return '<option value="' + escapeHtml(k) + '">Origin: ' + escapeHtml(k.toLowerCase()) + '</option>';
    }).join("");
  }

  // Only offer the availability choices this registry can answer.
  if (manualsAvailability) {
    Array.prototype.slice.call(manualsAvailability.options).forEach(function (o) {
      if (o.value !== "any" && !manuals.some(function (m) { return statusOf(m) === o.value; })) {
        manualsAvailability.removeChild(o);
      }
    });
    manualsAvailability.hidden = manualsAvailability.options.length < 3;
  }

  [[manualsType, "type"], [manualsAvailability, "manual"], [manualsOrigin, "origin"], [manualsSort, "sort"]].forEach(function (pair) {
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
  var altClear = document.getElementById("alt-clear");
  var ALT_GROUPS = ["type", "brand", "figure", "none"];
  var ALT_SORTS = ["default", "price-asc", "price-desc", "name"];
  var NO_MAKER = "-";
  var altState = { filter: "All", status: "All", madeFor: "all", maker: "All", sort: "default", group: "type", query: "", part: "" };

  function makerOf(a) {
    return a.brand || NO_MAKER;
  }

  function altCard(a) {
    return R.altCardHtml(a, { root: ROOT, money: money() });
  }

  function altFiltered() {
    var s = altState;
    return s.filter !== "All" || s.status !== "All" || s.madeFor !== "all" || s.maker !== "All" || s.query !== "";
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
    var inFilters = alternatives.filter(function (a) {
      if (s.filter !== "All" && a.category !== s.filter) return false;
      if (s.status !== "All" && altStatusOf(a) !== s.status) return false;
      if (s.madeFor !== "all" && (R.forMetalBuild(a) ? "metal-build" : "kit") !== s.madeFor) return false;
      return s.maker === "All" || makerOf(a) === s.maker;
    });
    var found = searchAll(s.query);
    var filtered = inFilters.filter(function (a) { return found.parts.indexOf(a) !== -1; });
    renderAlso(s.query, found, altNote);
    var narrowed = altFiltered();

    if (altCount) {
      altCount.textContent = narrowed
        ? filtered.length + " of " + plural(alternatives.length, "alternative")
        : plural(alternatives.length, "alternative");
    }
    if (altClear) altClear.hidden = !narrowed;

    if (!filtered.length) {
      altGrid.innerHTML = noResultsHtml("parts", s);
      return;
    }

    altGrid.innerHTML = R.alternativesHtml(sortAlternatives(filtered, s.sort), s.group, { root: ROOT, money: money() }, brands);
  }

  function showAlternatives(opts) {
    opts = opts || {};
    var s = altState;
    s.filter = alternatives.some(function (a) { return a.category === opts.category; }) ? opts.category : "All";
    s.status = alternatives.some(function (a) { return altStatusOf(a) === opts.status; }) ? opts.status : "All";
    s.madeFor = (opts.madeFor === "metal-build" || opts.madeFor === "kit") && altFor && !altFor.hidden ? opts.madeFor : "all";
    s.maker = alternatives.some(function (a) { return makerOf(a) === opts.maker; }) ? opts.maker : "All";
    if (ALT_SORTS.indexOf(opts.sort) !== -1) s.sort = opts.sort;
    if (ALT_GROUPS.indexOf(opts.group) !== -1) s.group = opts.group;
    s.query = (opts.query || "").trim();
    setSelect(altGroup, s.group);
    if (altSearch) altSearch.value = s.query;
    if (altFilters) setFilter(altFilters, s.filter);
    if (altFor) setFilter(altFor, s.madeFor);
    setSelect(altStatus, s.status);
    setSelect(altMaker, s.maker);
    setSelect(altSort, s.sort);
    renderAlternatives();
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

  // Sold for Metal Build, or sold for 1/100 plastic kits. The switch only
  // shows once the list has both.
  if (altFor) {
    altFor.hidden = !(alternatives.some(R.forMetalBuild) && alternatives.some(function (a) { return !R.forMetalBuild(a); }));
    altFor.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-filter]");
      if (!btn) return;
      altState.madeFor = btn.getAttribute("data-filter");
      setFilter(altFor, altState.madeFor);
      renderAlternatives();
      syncUrl();
    });
  }

  if (altStatus) {
    var statusKeys = R.ALT_STATUSES.filter(function (s) {
      return alternatives.some(function (a) { return altStatusOf(a) === s; });
    });
    altStatus.innerHTML = '<option value="All">Status: any</option>' + statusKeys.map(function (s) {
      return '<option value="' + s + '">Status: ' + s + '</option>';
    }).join("");
    altStatus.hidden = statusKeys.length < 2;
  }

  if (altMaker) {
    var makers = [];
    alternatives.forEach(function (a) {
      if (a.brand && makers.indexOf(a.brand) === -1) makers.push(a.brand);
    });
    makers.sort(function (a, b) { return R.normalize(a).localeCompare(R.normalize(b), "en"); });
    altMaker.innerHTML = '<option value="All">Maker: all</option>' + makers.map(function (m) {
      return '<option value="' + escapeHtml(m) + '">Maker: ' + escapeHtml(m) + '</option>';
    }).join("") + (alternatives.some(function (a) { return !a.brand; })
      ? '<option value="' + NO_MAKER + '">Maker: not stated</option>' : '');
    altMaker.hidden = makers.length < 1;
  }

  [[altStatus, "status"], [altMaker, "maker"], [altSort, "sort"], [altGroup, "group"]].forEach(function (pair) {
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
  //   mb-alternatives/?cat=&status=&for=metal-build|kit&maker=&sort=&group=brand|figure|none&q=&part=
  // push: true adds a step for the Back button. Used when a part is opened;
  // filters and typing only update the current address.
  function syncUrl(push) {
    if (!history || !history.replaceState) return;
    var params = new URLSearchParams();
    if (PAGE === "metal-build") {
      if (manualsState.filter !== "All") params.set("series", manualsState.filter);
      if (manualsState.type !== "All") params.set("type", manualsState.type);
      if (manualsState.manual !== "any") params.set("manual", manualsState.manual);
      if (manualsState.origin !== "any") params.set("origin", manualsState.origin);
      if (manualsState.sort !== "newest") params.set("sort", manualsState.sort);
      if (manualsState.query) params.set("q", manualsState.query);
    } else if (PAGE === "mb-alternatives") {
      if (altState.filter !== "All") params.set("cat", altState.filter);
      if (altState.status !== "All") params.set("status", altState.status);
      if (altState.madeFor !== "all") params.set("for", altState.madeFor);
      if (altState.maker !== "All") params.set("maker", altState.maker);
      if (altState.sort !== "default") params.set("sort", altState.sort);
      if (altState.group !== "type") params.set("group", altState.group);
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

  // One handler for the link beside the count and the button in an empty list.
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
  });

  // ---------- HOME ----------
  var homeNewest = document.getElementById("home-newest");
  var homeAlts = document.getElementById("home-alts");

  function renderHome() {
    if (homeNewest) {
      // Home is the shortcut to a PDF, so only releases that have one.
      var released = manuals.filter(function (m) {
        return m.pdf && R.releaseKey(m.release) && !R.isFuture(m.release, TODAY);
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
    if (stat === "panel-manuals" && manuals.length) {
      el.textContent = pdfTotal === manuals.length ? "All " + pdfTotal : pdfTotal + " of " + plural(manuals.length, "release");
    } else if (stat.indexOf("panel-") === 0) {
      var inGroup = alternatives.filter(function (a) { return a.category === stat.slice(6); }).length;
      if (inGroup) el.textContent = inGroup + " from other makers";
    } else if (stat === "alts" && alternatives.length) {
      el.textContent = "See all " + alternatives.length + " →";
    }
  });

  // ---------- ONE RELEASE ----------
  // The page arrives complete. This adds what depends on the reader: whether
  // the release is out yet, and prices in their currency.
  var releaseInfo = document.getElementById("release-info");
  var releaseMore = document.getElementById("release-more");
  var release = PAGE === "release" && manuals.filter(function (m) { return R.slug(m.name) === html.getAttribute("data-release"); })[0];

  function renderRelease() {
    if (!release || !releaseInfo || !releaseMore) return;
    var ctx = { root: ROOT, today: TODAY, altLinks: manualAltLinks, seriesNames: seriesNames, money: money(), manuals: manuals, alternatives: alternatives };
    releaseInfo.innerHTML = R.releaseInfoHtml(release, ctx);
    releaseMore.innerHTML = R.releaseMoreHtml(release, ctx);
  }

  // ---------- PRICES ----------
  // Everything that shows a price, redrawn when the currency or the rates change.
  function renderPrices() {
    renderRateNotes();
    renderManuals();
    renderAlternatives();
    renderHome();
    renderRelease();
    if (detail && detail.classList.contains("is-open") && altByName[altState.part]) {
      var keep = detailBody.scrollTop;
      renderDetail(altByName[altState.part]);
      detailBody.scrollTop = keep;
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
    var note = "Seen at " + escapeHtml(price.original) + where + (seen ? ", " + seen : ", date not noted") + ". ";
    if (price.converted) {
      note += "Converted at " + (rates.source === "saved" ? "a saved rate from " : "the rate of ") +
        (R.dayLabel(rates.date) || "an unknown date") + ". ";
    }
    note += "The shop's price today may be different.";
    return '<div class="detail-price-box">' +
      '<span class="detail-price">' + escapeHtml(price.text) + '</span>' +
      '<p class="detail-price-note">' + note + '</p>' +
    '</div>';
  }

  function renderDetail(alt) {
    detailTitle.textContent = alt.name;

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
        (alt.description ? '<p class="detail-description">' + escapeHtml(alt.description) + '</p>' :
          (alt.notes ? '<p class="detail-description">' + escapeHtml(alt.notes) + '</p>' : '')) +
        factsHtml +
        fitsHtml +
        actions +
        '<p class="detail-tell">Tried it? <a href="https://www.instagram.com/mechenable/" target="_blank" rel="noopener noreferrer">Tell me how it fits</a>.</p>' +
      '</div>';
  }

  function openDetail(name, trigger, push) {
    var alt = altByName[name];
    if (!alt || !detail) return;
    altState.part = name;
    renderDetail(alt);
    detail.removeAttribute("hidden");
    detail.classList.add("is-open");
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
    if (detailTrigger && typeof detailTrigger.focus === "function") detailTrigger.focus();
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
    var at = -1, best = "manuals";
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
      var found = searchAll(query), m = found.manuals.length, p = found.parts.length;
      var showM = Math.min(m, Math.max(PREVIEW_MAX / 2, PREVIEW_MAX - p)), showP = Math.min(p, PREVIEW_MAX - showM);
      best = p > 0 && (!m || PAGE === "mb-alternatives") ? "parts" : "manuals";
      list.innerHTML = m + p
        ? (found.close ? '<p class="preview-note">No exact match. These are close.</p>' : '') +
          group("Manuals", m, ranked(R.sortManuals(found.manuals, "newest"), query).slice(0, showM).map(function (x) {
            return row(R.manualUrl(x.name, { root: ROOT }), x, [x.type, seriesNames[x.series] || x.series].join(" · "), R.manualBadge(x, TODAY));
          })) +
          group("Parts", p, ranked(found.parts, query).slice(0, showP).map(function (x) {
            return row(R.partUrl(x.name, { root: ROOT }), x, [R.categoryLabel(x.category), x.brand].filter(Boolean).join(" · "), R.statusBadge(x), true);
          })) +
          '<a role="option" aria-selected="false" tabindex="-1" class="preview-all" href="' + escapeHtml(listUrl(best, query)) + '">See all ' + (m + p > 1 ? (m + p) + " results" : "results") + '</a>'
        : '<p class="preview-note">Nothing for “' + escapeHtml(query) + '”. Try a figure, a series or a maker.</p><div class="preview-try">' +
          TRY.map(function (w) { return '<button type="button" role="option" aria-selected="false" tabindex="-1" class="chip" data-try="' + w + '">' + w + '</button>'; }).join("") + '</div>';
      options().forEach(function (o, i) { o.id = "search-option-" + i; });
      say.textContent = m + p ? plural(m, "manual") + ", " + plural(p, "part") : "No results";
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
      if (e.target.closest(".preview-all") && PAGE !== "home") { e.preventDefault(); input.blur(); }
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
    // Enter on Home goes to the list that has the most to show.
    if (input.form) input.form.addEventListener("submit", function (e) {
      var query = input.value.trim();
      if (!query) return;
      e.preventDefault();
      var found = searchAll(query);
      location.href = listUrl(found.parts.length && !found.manuals.length ? "parts" : "manuals", query);
    });
  });

  // ---------- PHONE LIST TOOLS ----------
  // On a phone the search box stays under the nav while the list scrolls, and
  // the menus wait behind a Filters button. The breakpoint matches css/styles.css.
  var phone = window.matchMedia ? window.matchMedia("(max-width: 640px)") : { matches: false };
  var tools = document.querySelector(".list-tools");
  var toolsBar = tools && tools.querySelector(".controls");
  var toolsMenus = tools && tools.querySelector(".selects");
  var toolsToggle = tools && tools.querySelector("[data-filter-toggle]");
  var toolsCount = toolsToggle && toolsToggle.querySelector(".filter-n");
  var resultsBar = document.querySelector(".results-bar");
  var resultsTools = document.querySelector(".results-tools");
  var listAbout = document.querySelector(".list-about");

  function openTools(open) {
    tools.classList.toggle("is-open", open);
    toolsToggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  // How many menus are set, so a hidden filter is never a surprise.
  function renderToolsCount() {
    if (!toolsCount) return;
    var s = PAGE === "metal-build" ? manualsState : altState;
    var set = (PAGE === "metal-build" ? [s.type !== "All", s.manual !== "any", s.origin !== "any"]
      : [s.status !== "All", s.maker !== "All", s.madeFor !== "all"]).filter(Boolean).length;
    toolsCount.textContent = set || "";
    toolsCount.hidden = !set;
    toolsToggle.setAttribute("aria-label", set ? "Filters, " + set + " in use" : "Filters");
  }
  function fitTools() {
    // Sort and currency sit beside the count on a wide screen, in the menu on a phone.
    if (phone.matches) toolsMenus.appendChild(resultsTools); else resultsBar.appendChild(resultsTools);
    if (listAbout) { listAbout.open = !phone.matches; listAbout.classList.add("is-ready"); }
  }
  // A shorter list would leave the reader past its end, so go back to its start.
  function showListStart() {
    renderToolsCount();
    if (!phone.matches) return;
    var bar = toolsBar.getBoundingClientRect();
    var top = resultsBar.getBoundingClientRect().top;
    if (top < bar.top) window.scrollTo(0, window.scrollY + top - bar.top - toolsBar.querySelector(".search").offsetHeight - 16);
  }
  if (tools && toolsToggle && resultsBar && resultsTools) {
    fitTools();
    if (phone.addEventListener) phone.addEventListener("change", fitTools);
    toolsToggle.addEventListener("click", function () { openTools(!tools.classList.contains("is-open")); });
    tools.addEventListener("input", showListStart);
    tools.addEventListener("change", showListStart);
    tools.addEventListener("click", function (e) { if (e.target.closest("[data-filter]")) showListStart(); });
    resultsBar.addEventListener("click", function (e) { if (e.target.closest("[data-clear]")) setTimeout(renderToolsCount, 0); });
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
        maker: params.get("maker"), sort: params.get("sort"), query: params.get("q")
      });
      var wanted = params.get("part");
      if (wanted && altByName[wanted]) {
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
  if (tools) renderToolsCount();
  if (PAGE !== "home") window.addEventListener("popstate", function () { applyUrl(false); });

  // The redraw replaced the element a "#m-..." link pointed at. Go there again.
  if (location.hash.length > 1 && PAGE !== "home") {
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }

  // ---------- Insights: "Up or down?" ----------
  var calc = document.getElementById("outlook");
  if (calc) (function () {
    var data = JSON.parse(calc.getAttribute("data-model"));
    var result = calc.querySelector("[data-result]"), pic = calc.querySelector("[data-pic]");
    var fields = calc.elements, start;
    // A series brings its usual settings. A release brings its own.
    function load(next) {
      start = next;
      fields.sold.value = start.sold;
      fields.newer.value = start.newer ? "yes" : "no";
      fields.years.value = start.years;
      fields.pay.value = start.list;
      if (start.image) pic.src = ROOT + start.image;
      draw();
    }
    function loadSeries() {
      var key = fields.series.value;
      fields.release.innerHTML = '<option value="">Typical figure</option>' + data.figures.map(function (f, i) {
        return f.series === key ? '<option value="' + i + '">' + escapeHtml(f.name) + '</option>' : "";
      }).join("");
      load(data.series[key]);
    }
    function draw() {
      ["years", "keep"].forEach(function (name) {
        calc.querySelector("[data-" + name + "]").textContent = fields[name].value;
      });
      calc.querySelectorAll("[data-pay]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(+fields.pay.value === start[b.getAttribute("data-pay")]));
      });
      if (!(+fields.pay.value > 0)) { result.innerHTML = '<p>Enter what you pay.</p>'; return; }
      result.innerHTML = R.outlookHtml(data.model, {
        sold: fields.sold.value, line: start.line, newer: fields.newer.value === "yes", years: +fields.years.value, keep: +fields.keep.value,
        pay: +fields.pay.value, to: fields.to.value, list: start.list, from: start, share: start.share, ask: start.ask
      }, money());
    }
    fields.series.addEventListener("change", loadSeries);
    fields.release.addEventListener("change", function () {
      load(this.value === "" ? data.series[fields.series.value] : data.figures[+this.value]);
    });
    calc.addEventListener("input", function (e) { if (e.target !== fields.series && e.target !== fields.release) draw(); });
    calc.addEventListener("submit", function (e) { e.preventDefault(); });
    calc.addEventListener("click", function (e) {
      var button = e.target.closest("[data-pay]");
      if (button) { fields.pay.value = start[button.getAttribute("data-pay")]; draw(); }
    });
    loadSeries();
  })();

  if (!ratesFresh) fetchRates(0);
})();
