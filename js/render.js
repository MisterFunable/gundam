// Shared, DOM-free rendering. The browser (js/app.js) and the page generator
// (tools/build-pages.mjs) both use it, so the HTML that ships in the static
// pages is the same HTML the app draws.
(function (root) {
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
      .every(function (word) {
        return /[ぁ-ヿ一-龯]/.test(word) ? hay.replace(/\s/g, "").includes(word) : hay.indexOf(" " + word) !== -1;
      });
  }

  // Other words people use for the same thing, English and Spanish.
  var SAME = [
    ["antenna", "vfin", "horn", "horns", "crest", "antena", "cuerno"],
    ["sword", "katana", "blade", "saber", "espada"],
    ["launcher", "bazooka", "cannon", "gun", "canon"],
    ["backpack", "striker", "mochila"],
    ["wing", "wings", "alas"],
    ["hand", "hands", "manos", "mano"],
    ["head", "cabeza"],
    ["led", "light", "lights", "luz", "luces"],
    ["qant", "quanta"], ["avalanche", "dash"]
  ];
  function editsApart(a, b) {
    // True when one typed letter is wrong, missing, extra or swapped.
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = a.length, k = b.length;
    while (i < j && i < k && a[i] === b[i]) i++;
    while (j > i && k > i && a[j - 1] === b[k - 1]) { j--; k--; }
    if (j - i <= 1 && k - i <= 1) return true;
    return j - i === 2 && k - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
  }
  // A wider search for when matches() finds nothing worth showing: it also
  // accepts the words in SAME and one typing mistake in words of 4 letters or more.
  function matchesLoosely(text, query) {
    var punctuation = /[^\p{L}\p{N}\s]+/gu;
    var plain = normalize(text);
    var words = (plain.replace(punctuation, "") + " " + plain.replace(punctuation, " ")).split(/\s+/).filter(Boolean);
    return normalize(query).replace(punctuation, "").split(/\s+/).filter(Boolean).every(function (typed) {
      var wanted = [typed];
      SAME.forEach(function (group) { if (group.indexOf(typed) !== -1) wanted = wanted.concat(group); });
      return words.some(function (word) {
        return wanted.some(function (w) { return word.indexOf(w) === 0; }) ||
          (typed.length > 3 && (editsApart(typed, word) || editsApart(typed, word.slice(0, typed.length))));
      });
    });
  }

  // "Hi-ν Gundam (Metal Build Expo)" -> "hi-nu-gundam-metal-build-expo", for anchors.
  function slug(str) {
    return normalize(str).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  function tagClass(prefix, val) {
    return prefix + "-" + String(val).replace(/[^A-Za-z0-9]/g, "-");
  }

  function isExternal(href) {
    return /^https?:\/\//i.test(href);
  }

  // Data paths are written from the site root ("assets/..."). Pages one folder
  // down pass "../" so the same entry works everywhere.
  function asset(rootPath, path) {
    if (!path || isExternal(path) || /^(\/|data:|#)/.test(path)) return path || "";
    return (rootPath || "") + path;
  }

  function thumbUrl(image) {
    return image.replace(/\/([^/]+)\.(png|jpe?g)$/i, "/thumbs/$1.webp");
  }

  // The zoom view loads a WebP made from each PNG. The JPGs are small already.
  function largeUrl(image) {
    return image.replace(/\/([^/]+)\.png$/i, "/large/$1.webp");
  }

  // ---------- DATES ----------
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function releaseLabel(release) {
    var parts = String(release || "").split("-");
    if (!/^\d{4}$/.test(parts[0])) return "";
    if (parts.length < 2) return parts[0];
    var month = MONTHS[parseInt(parts[1], 10) - 1];
    if (!month) return "";
    return parts.length > 2 ? month + " " + parseInt(parts[2], 10) + ", " + parts[0] : month + " " + parts[0];
  }

  function pad2(n) {
    n = parseInt(n, 10);
    return (n < 10 ? "0" : "") + n;
  }

  // "2026", "2026-3" and "2026-03-14" become "2026", "2026-03" and
  // "2026-03-14", which sort as text. Anything else is "".
  function releaseKey(release) {
    var parts = String(release || "").split("-");
    if (!/^\d{4}$/.test(parts[0]) || parts.length > 3) return "";
    for (var i = 1; i < parts.length; i++) {
      if (!/^\d{1,2}$/.test(parts[i])) return "";
      parts[i] = pad2(parts[i]);
    }
    return parts.join("-");
  }

  function todayKey(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  // A release is only as precise as it was written: "2027-03" is in the future
  // until March 2027 starts.
  function isFuture(release, today) {
    var key = releaseKey(release);
    return key !== "" && key > String(today).slice(0, key.length);
  }

  // A month-only shipping window stays on the calendar through its last day.
  function scheduled(release, today) {
    var key = releaseKey(release);
    return isFuture(release, today) || (key.length === 7 && key === String(today).slice(0, 7));
  }

  // A separate order window can have its own Tamashii item number, even
  // when the box contents and manual are unchanged.
  function shippingSchedule(manuals, today) {
    var events = [];
    manuals.forEach(function (m) {
      function add(date, item) {
        if (scheduled(date, today) || date === today) events.push({ release: date, figure: m, item: item });
      }
      add(m.release);
      (m.runs || []).forEach(function (run) { add(run.date, run.item); });
    });
    return sortManuals(events, "oldest");
  }

  function itemNumber(m) {
    var id = /tamashiiweb\.com\/item\/(\d+)\//.exec(m.product);
    return id ? id[1] : "";
  }
  // Some archived Bandai manuals use the JAN as their filename. Treat it as
  // a reference to the document, never as proof of a particular box variant.
  function manualNumber(m) {
    var jan = /bandainamco-bcpombucket1\.s3\.amazonaws\.com\/docs\/answers\/url\/(\d{13})\.pdf$/.exec(m.pdf);
    return jan ? jan[1] : "";
  }
  function lookupRelease(query) {
    var q = query.trim().normalize("NFKC");
    var product = /^(?:https?:\/\/)?(?:www\.)?tamashiiweb\.com\/(?:[a-z-]+\/)?item\/(\d+)(?:[/?#]|$)/i.exec(q);
    var mfc = /^(?:https?:\/\/)?(?:www\.)?myfigurecollection\.net\/item\/(\d+)(?:[/?#]|$)/i.exec(q);
    var named = /^(mfc|tamashii|jan)[ #:-]*(\d+)$/i.exec(q);
    var id = product ? product[1] : mfc ? mfc[1] : named ? named[2] : /^\d{4,13}$/.test(q) && !/^(?:19|20)\d{2}$/.test(q) ? q : "";
    if (!id) return null;
    var type = product ? "tamashii" : mfc ? "mfc" : named ? named[1].toLowerCase() : "";
    return function (m) {
      return ((!type || type === "tamashii") && (itemNumber(m) === id ||
        (m.runs || []).some(function (run) { return String(run.item) === id; }))) ||
        ((!type || type === "mfc") && String(m.mfc) === id) ||
        ((!type || type === "jan") && manualNumber(m) === id);
    };
  }

  // Only this edition's instructions count. Guides may cover another release.
  function hasManual(m) {
    return !!(m.pdf || m.manualPhotos);
  }
  // Generated pages have no "today" and must not change by the day.
  function manualStatus(m, today) {
    if (hasManual(m)) return "has";
    if (!today) return "nopdf";
    return scheduled(m.release, today) ? "upcoming" : "missing";
  }

  var STATUS_TEXT = { upcoming: "Upcoming", missing: "Manual not found yet", nopdf: "No manual yet" };

  // Entries with no release date go last whichever way the dates run.
  function sortManuals(list, by) {
    return list.map(function (m, i) {
      return { m: m, i: i, key: releaseKey(m.release) };
    }).sort(function (a, b) {
      if (by === "name") {
        return normalize(a.m.name).localeCompare(normalize(b.m.name), "en", { numeric: true }) || a.i - b.i;
      }
      if (by === "price-asc" || by === "price-desc") {
        if (!a.m.msrp !== !b.m.msrp) return a.m.msrp ? -1 : 1;
        if (a.m.msrp && a.m.msrp !== b.m.msrp) return (a.m.msrp - b.m.msrp) * (by === "price-asc" ? 1 : -1);
      }
      if (!a.key !== !b.key) return a.key ? -1 : 1;
      if (a.key !== b.key) return (a.key < b.key ? -1 : 1) * (by === "oldest" ? 1 : -1);
      return a.i - b.i;
    }).map(function (x) { return x.m; });
  }

  // ---------- MONEY ----------
  // International English writes "US$7", "CLP 15,900" and "JP¥44,000", so a
  // dollar sign is never left to mean pesos.
  var formatters = {};
  function formatMoney(amount, code) {
    var whole = Math.abs(amount) >= 100 || amount % 1 === 0;
    var key = code + (whole ? ":0" : ":d");
    try {
      if (!formatters[key]) {
        var options = { style: "currency", currency: code };
        if (whole) { options.minimumFractionDigits = 0; options.maximumFractionDigits = 0; }
        formatters[key] = new Intl.NumberFormat("en-001", options);
      }
      return formatters[key].format(amount).replace(/\u00a0/g, " ");
    } catch (e) {
      return code + " " + amount;
    }
  }

  // rates: how many of each currency one US dollar buys, keyed "eur", "clp"...
  function convert(amount, from, to, rates) {
    if (typeof amount !== "number" || !isFinite(amount) || !rates) return null;
    var a = from === "USD" ? 1 : rates[String(from).toLowerCase()];
    var b = to === "USD" ? 1 : rates[String(to).toLowerCase()];
    if (!(a > 0) || !(b > 0)) return null;
    return amount / a * b;
  }

  // A converted price is an estimate, so it is not shown to the cent:
  // three figures from 1,000 up, whole units from 100, one decimal below.
  function roundConverted(v) {
    if (v >= 1000) {
      var step = Math.pow(10, Math.floor(Math.log(v) / Math.LN10) - 2);
      return Math.round(v / step) * step;
    }
    if (v >= 100) return Math.round(v);
    return Math.round(v * 10) / 10;
  }

  // money: { currency: "EUR", rates: {...} } or null to leave prices as written.
  // Returns null when there is no price, else
  // { original: "~US$7", text: "≈ €6.50", converted: true }.
  function priceView(amount, code, approx, money) {
    if (typeof amount !== "number" || !isFinite(amount) || !code) return null;
    var original = (approx ? "~" : "") + formatMoney(amount, code);
    var view = { original: original, text: original, converted: false };
    if (money && money.currency && money.currency !== code) {
      var value = convert(amount, code, money.currency, money.rates);
      if (value != null) {
        view.text = "≈ " + formatMoney(roundConverted(value), money.currency);
        view.converted = true;
      }
    }
    return view;
  }

  // ---------- IMAGES ----------
  // Thumbnail first. If it is missing the full image is tried, then a
  // placeholder (see the error listener in app.js).
  function cardImg(image, alt, ctx) {
    var full = asset(ctx.root, image);
    return '<img loading="lazy" decoding="async" src="' + escapeHtml(thumbUrl(full)) + '" data-full="' + escapeHtml(full) + '" alt="' + escapeHtml(alt) + '" width="400" height="300">';
  }

  // ---------- MANUAL CARD ----------
  var ICON_OPEN = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>';
  var ICON_DOWNLOAD = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

  function partUrl(name, ctx) {
    return (ctx.root || "") + "mb-alternatives/?part=" + encodeURIComponent(name);
  }
  // Every release has a page of its own, named after it.
  function manualUrl(name, ctx) {
    return (ctx.root || "") + "metal-build/" + slug(name) + "/";
  }

  // ---------- CARDS ----------
  // The whole card opens the item. Save, zoom and external links are separate controls.
  function saveKey(name, part) {
    return (part ? "p-" : "m-") + slug(name);
  }
  function saveButtonHtml(name, part) {
    return '<button type="button" class="save-btn needs-js" data-save="' + saveKey(name, part) +
      '" aria-pressed="false" aria-label="Save ' + escapeHtml(name) + '" title="Save">' +
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/></svg></button>';
  }
  var ICON_ZOOM = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></svg>';
  function cardHtml(c, ctx) {
    var name = escapeHtml(c.name);
    var to = 'href="' + escapeHtml(c.href) + '"' + (c.part ? ' data-part="' + name + '"' : '');
    return (
      '<article class="card ' + c.kind + '"' + (ctx.noId ? '' : ' id="' + saveKey(c.name, c.part) + '"') + '>' +
        (c.image
          ? '<div class="card-media">' + cardImg(c.image, c.alt, ctx) +
            '<button type="button" class="zoom-btn needs-js" data-zoom-name="' + name + '" data-zoom="' + escapeHtml(asset(ctx.root, c.image)) + '" aria-label="Zoom photo of ' + name + '">' + ICON_ZOOM + '</button></div>'
          : '<div class="card-media no-image" aria-hidden="true">' + escapeHtml(c.blank) + '</div>') +
        saveButtonHtml(c.name, c.part) +
        '<div class="card-body">' +
          '<div class="card-summary">' +
            '<p class="card-kicker">' + escapeHtml(c.label) + '</p>' +
            '<h3 class="card-name"><a class="card-link" ' + to + '>' + name + '</a></h3>' +
            (c.line ? '<p class="card-line">' + escapeHtml(c.line) + '</p>' : '') +
          '</div>' +
          (c.price ? '<div class="card-price">' + c.price + '</div>' : '') +
          (c.more || "") +
          '<div class="card-actions">' + (c.status || "") +
            (!c.status || !c.out ? '<span class="card-details" aria-hidden="true">Details →</span>' : '') +
            (c.out || "") +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  var MANUAL_BADGE = { has: "Manual available", upcoming: "Upcoming", missing: "Manual not found", nopdf: "No manual yet" };
  function manualBadge(m, today) {
    var status = manualStatus(m, today);
    var label = MANUAL_BADGE[status];
    if (status === "upcoming" && !isFuture(m.release, today)) label = "Scheduled this month";
    if (m.manualPhotos) label = "Manual photos";
    if (m.guide) label = m.guide.manuals ? (m.guide.manuals.length === 1 ? "Related PDF" : "Related PDFs") : "Photo review";
    return '<span class="badge badge-manual-' + status + '">' + label + '</span>';
  }

  // ctx: { root, today, seriesNames, money }
  function manualCardHtml(m, ctx) {
    ctx = ctx || {};
    var external = m.pdf && isExternal(m.pdf);
    var video = ctx.videoReleases && ctx.videoReleases.has(slug(m.name));
    // Bandai's Japanese list price, then how far the aftermarket is from it.
    var price = priceView(m.msrp, "JPY", false, ctx.money);
    var after = afterHtml(m, ctx.money);
    return cardHtml({
      kind: "manual-card",
      name: m.name, href: manualUrl(m.name, ctx), image: m.image, alt: "Metal Build " + m.name, blank: "No photo yet",
      label: [(ctx.seriesNames || {})[m.series] || m.series, m.type].filter(Boolean).join(" · "),
      line: releaseLabel(m.release),
      status: hasManual(m) || video || ctx.productVideo ? "" : manualBadge(m, ctx.today),
      price: (price ? '<span class="msrp-value" title="List price in Japan">' + escapeHtml(price.original) + '</span>' +
          (price.converted ? ' <span class="msrp-conv">' + escapeHtml(price.text) + '</span>' : '') : '') +
        (after ? ' <span class="card-after">' + AFTER_TAG + ' ' + after.gap + '</span>' : ''),
      out: ctx.productVideo ? '<a class="link-btn primary" href="' + escapeHtml(ctx.productVideo.url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(ctx.productVideo.label + ' for ' + m.name + ' on ' + (ctx.productVideo.platform || 'YouTube')) + '"><span>' + escapeHtml(ctx.productVideo.label) + '</span>' + ICON_OPEN + '</a>'
        : video && (ctx.preferVideo || !hasManual(m)) ? '<a class="link-btn primary" href="' + escapeHtml(manualUrl(m.name, ctx)) + '#manual-excerpts" aria-label="Manual clips for ' + escapeHtml(m.name) + '">Manual clips</a>'
        : m.pdf ? '<a class="link-btn primary" href="' + escapeHtml(asset(ctx.root, m.pdf)) + '" target="_blank" rel="noopener noreferrer" aria-label="Manual (PDF, ' + (external ? "opens another site" : "opens in a new tab") + '): ' + escapeHtml(m.name) + '"><span>Manual PDF</span>' + ICON_OPEN + '</a>'
        : m.manualPhotos ? '<a class="link-btn primary" href="' + escapeHtml(manualUrl(m.name, ctx)) + '#manual" aria-label="Manual photos for ' + escapeHtml(m.name) + '">Manual photos</a>'
        : ""
    }, ctx);
  }

  // ---------- ALTERNATIVE CARD ----------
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

  // Sold for Metal Build, or for 1/100 plastic kits of the same design.
  function forMetalBuild(a) {
    return a.madeFor === "metal-build";
  }
  function madeForLabel(a) {
    return forMetalBuild(a) ? "Metal Build" : "1/100 kits";
  }
  function categoryLabel(key) {
    return { Expansion: "Expansion set", Weapon: "Weapon", Part: "Replacement part" }[key] || String(key || "");
  }

  // An entry that says nothing about its status has not been checked either.
  // A part sold for 1/100 kits has only ever been tried on kits, so unless the
  // owner has it, its status says that nobody has confirmed it on a Metal Build.
  var KIT_STATUS = "Compatibility not confirmed";
  var ALT_STATUSES = ["Owned", "Community-tested", "Unverified", KIT_STATUS];
  function altStatusOf(a) {
    if (!forMetalBuild(a) && a.status !== "Owned") return KIT_STATUS;
    return ALT_STATUSES.indexOf(a.status) !== -1 ? a.status : "Unverified";
  }
  // Only an owner's or the community's test counts as a fit.
  function fitConfirmed(a) {
    return altStatusOf(a) === "Owned" || altStatusOf(a) === "Community-tested";
  }
  function intendedFor(a) {
    var figures = (a.figures || []).join(", ");
    if (!figures) return "";
    return (fitConfirmed(a) ? "Fits " : "Intended for ") +
      (figures === "Any 1/100" ? "any 1/100 kit" : (forMetalBuild(a) ? "Metal Build " : "1/100 ") + figures);
  }
  function statusBadge(a) {
    return '<span class="badge ' + tagClass("badge", altStatusOf(a).toLowerCase()) + '">' + altStatusOf(a) + '</span>';
  }

  function altPrice(a, money) {
    return priceView(a.priceAmount, a.priceCurrency, a.priceApprox, money);
  }

  // "2026-12-29" -> "Dec 29, 2026"
  function dayLabel(day) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(day)) ? releaseLabel(day) : "";
  }

  // ctx: { root, money }
  function altCardHtml(a, ctx) {
    ctx = ctx || {};
    var price = altPrice(a, ctx.money);
    var vk = vendorFromUrl(a.url);
    var shop = vk === "generic" ? (a.vendor || "Shop") : vendorLabel(vk);

    // The long text and the manual links are in the page for readers without
    // JavaScript and for search engines. With JavaScript they are in the dialog.
    var related = a.compatibleWith || [];
    var facts = (price && dayLabel(a.priceSeen) ? "Price seen " + dayLabel(a.priceSeen) + (a.vendor ? " on " + a.vendor : "") + ". " : "") +
      (a.assembly ? "Assembly: " + String(a.assembly).toLowerCase() + "." : "");
    var more = [a.notes, a.description, facts].filter(Boolean).map(function (text) { return '<p>' + escapeHtml(text) + '</p>'; }).join("") +
      (related.length ? '<p>' + relatedLabel(a) + ": " + related.map(function (n) {
        return '<a href="' + escapeHtml(manualUrl(n, ctx)) + '">' + escapeHtml(n) + '</a>';
      }).join(", ") + '</p>' : '');

    return cardHtml({
      kind: "alt-card",
      name: a.name, href: partUrl(a.name, ctx), part: true, image: a.image, alt: a.name + (a.brand ? " by " + a.brand : ""), blank: categoryLabel(a.category),
      label: [a.brand, a.code || categoryLabel(a.category)].filter(Boolean).join(" · "),
      line: intendedFor(a),
      status: statusBadge(a),
      price: price
        ? '<span class="msrp-value"' + (price.converted ? ' title="Seen at ' + escapeHtml(price.original) + '. Converted at a current exchange rate."' : '') + '>' + escapeHtml(price.text) + '</span>'
        : (a.url ? 'No price yet' : 'Listing gone'),
      more: more ? '<div class="card-more">' + more + '</div>' : "",
      out: a.url ? '<a class="link-btn primary" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener noreferrer nofollow" aria-label="' + escapeHtml(shop) + ' (opens the shop): ' + escapeHtml(a.name) + '"><span>' + escapeHtml(shop) + '</span>' + ICON_OPEN + '</a>' : ""
    }, ctx);
  }
  // What the linked releases are to a part: a fit, the aim, or just the same design.
  function relatedLabel(a) {
    return fitConfirmed(a) ? "Fits" : forMetalBuild(a) ? "Intended for" : "Same design in Metal Build";
  }

  // ---------- RELEASE PAGE ----------
  // The figure a release is of, without what sets this version apart:
  // "Destiny Gundam (Heine Custom)" and "Destiny Gundam" are both "destiny gundam".
  function figureKey(name) {
    return normalize(name)
      .replace(/\([^)]*\)/g, " ")
      .replace(/ -[^-]+-(?= |$)/g, " ")
      .replace(/ (\+|&|with the) .*$/, "")
      .replace(/\b\d+th( anniversary edition)?\b|\b(re-package|engineering edition|full package)(?= |$)/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function isOptionSet(m) {
    return m.type === "Option Set";
  }
  // The figure an option set names, as a key: the longest one wins, so a
  // "Strike Freedom Gundam" set is not taken for a "Freedom Gundam" one.
  function namedFigure(m, manuals) {
    if (m.forFigure) return figureKey(m.forFigure);
    var text = " " + normalize(m.name).replace(/[()]/g, " ").replace(/\s+/g, " ") + " ";
    return manuals.reduce(function (best, other) {
      if (isOptionSet(other) || other.series !== m.series) return best;
      var key = figureKey(other.name);
      return key.length > best.length && text.indexOf(" " + key + " ") !== -1 ? key : best;
    }, "");
  }
  // Match both the names and the exact weapon links, newest first:
  // { versions, sets (for a figure), figures (for an option set) }.
  function relatedReleases(m, manuals) {
    var key = figureKey(m.name);
    var others = sortManuals(manuals.filter(function (o) { return o !== m && o.series === m.series; }), "newest");
    var named = isOptionSet(m) ? namedFigure(m, manuals) : "";
    function supplies(option, figure) {
      var contents = (root.SET_CONTENTS || {})[figure.name];
      return contents && contents.separate && Object.values(contents.separate).indexOf(option.name) !== -1;
    }
    return {
      versions: others.filter(function (o) { return isOptionSet(o) === isOptionSet(m) && figureKey(o.name) === key; }),
      sets: isOptionSet(m) ? [] : others.filter(function (o) { return isOptionSet(o) && (supplies(o, m) || namedFigure(o, manuals) === key); }),
      figures: !isOptionSet(m) ? [] : others.filter(function (o) { return !isOptionSet(o) && (supplies(m, o) || (named && figureKey(o.name) === named)); })
    };
  }
  function partsFor(m, alternatives, altLinks) {
    var names = (altLinks || {})[m.name] || [];
    return alternatives.filter(function (a) {
      return names.indexOf(a.name) !== -1 || (a.compatibleWith || []).indexOf(m.name) !== -1;
    });
  }

  // Tamashii Web's own manual index starts here.
  var TAMASHII_MANUALS_FROM = "2022-04";
  function beforeTamashiiManuals(m) {
    var key = releaseKey(m.release);
    return key !== "" && key.slice(0, 7) < TAMASHII_MANUALS_FROM;
  }

  function sourceLink(url, label) {
    return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>';
  }

  function collectorLinksHtml(references) {
    if (!references || !references.length) return "";
    var heading = references.every(function (entry) { return entry.at; }) ? "Manual excerpts on video" :
      references.every(function (entry) { return entry.photo; }) ? "Manual photos (partial)" : "Reference material";
    var sameCredit = references.every(function (entry) { return !entry.photo && entry.credit === references[0].credit; });
    var sources = new Map();
    references.forEach(function (entry) {
      if (entry.photo) sources.set(entry.url, sourceLink(entry.url, entry.credit));
    });
    return '<section id="manual-excerpts" class="manual-excerpts"><header><strong>' + heading + '</strong>' +
      (sameCredit ? '<small>' + escapeHtml(references[0].credit) + '</small>' : '') + '</header>' +
      references.map(function (entry) {
        var time = entry.at ? '<b><span aria-hidden="true">▶</span> ' + escapeHtml(entry.at) + '</b>' : '';
        return '<a href="' + escapeHtml(entry.photo || entry.url) + '" target="_blank" rel="noopener noreferrer">' + time +
          '<span>' + escapeHtml(entry.label) + (sameCredit || entry.photo ? '' : '<small>' + escapeHtml(entry.credit) + '</small>') + '</span>' + ICON_OPEN + '</a>';
      }).join("") +
      (sources.size ? '<small class="photo-credits">' + Array.from(sources.values()).join("<br>") + '</small>' : '') + '</section>';
  }

  function sourceHelp(m) {
    var repo = "https://github.com/MisterFunable/gundam";
    var issue = repo + "/issues/new?title=" + encodeURIComponent("Manual source for " + m.name) +
      "&body=" + encodeURIComponent("Release: " + m.name + "\nhttps://mechenable.com/metal-build/" + slug(m.name) +
        "/\n\nPublic URL: \nCreator: \nTimestamp (m:ss) or page: \nVisible instructions: \nHow I identified the edition: ");
    return '<details class="release-help"><summary>Have a manual or video to share?</summary><p>' +
      sourceLink(issue, "Suggest a source on GitHub") + ' or ' +
      sourceLink("https://www.instagram.com/mechenable/", "message me on Instagram") + '.</p><p>' +
      'To open a pull request, ' + sourceLink(repo + "/edit/main/sources/manuals.json", "edit the source index") +
      ' using <code>' + escapeHtml(slug(m.name)) + '</code>. ' +
      sourceLink(repo + "/blob/main/CONTRIBUTING.md", "See examples") + '</p></details>';
  }

  function manualLinksHtml(m, ctx) {
    function button(url, label) {
      return '<a class="link-btn primary" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
        ICON_OPEN + '<span>' + escapeHtml(label) + '</span></a>';
    }
    var photos = m.manualPhotos, guide = m.guide;
    var title, links, note;
    if (photos) {
      title = "Manual photos";
      links = photos.pages.map(function (page) { return button(page.url, page.label); }).join("");
      note = "Instructions from " + sourceLink(photos.source, photos.credit);
      if (photos.cover) {
        note += " · " + sourceLink(photos.cover.url, "Cover photo") + " by " + sourceLink(photos.cover.source, photos.cover.credit);
      }
    } else {
      title = guide.manuals ? (guide.manuals.length === 1 ? "Related manual" : "Related manuals") : "Photo review";
      links = guide.manuals ? guide.manuals.map(function (name) {
        var source = ctx.manuals.find(function (item) { return item.name === name; });
        return button(asset(ctx.root, source.pdf), source.release.slice(0, 4) + " " + name + " (PDF)");
      }).join("") : button(guide.url, guide.source);
      note = escapeHtml(guide.note);
      if (guide.manuals && guide.url) note += " " + sourceLink(guide.url, "Setup photos by " + guide.source);
    }
    return '<div id="manual" class="manual-links"><strong>' + title + '</strong><div>' + links + '</div><p>' + note + '</p></div>';
  }

  // The column beside the photo. ctx: { root, today, seriesNames, money, manuals }
  function releaseInfoHtml(m, ctx) {
    var status = manualStatus(m, ctx.today);
    var series = (ctx.seriesNames || {})[m.series] || m.series;
    var list = (ctx.root || "") + "metal-build/";
    var launch = ctx.launch || { date: m.release, yen: m.msrp };
    var later = launch.date !== m.release;
    function priceLabel(yen) {
      var price = priceView(yen, "JPY", false, ctx.money);
      if (!price) return "Not known";
      return '<span class="msrp-value">' + escapeHtml(price.original) + '</span>' +
        (price.converted ? ' <span class="msrp-conv">' + escapeHtml(price.text) + '</span>' : '');
    }
    var origin = m.origin || {}, logo = origin.logo;
    var mark = logo ? '<img class="origin-logo' + (logo.style ? ' is-' + escapeHtml(logo.style) : '') +
      '" src="' + escapeHtml(asset(ctx.root, logo.image)) + '" alt="" width="104" height="40" decoding="async">' : '';
    var rows = [
      ["Series", '<a href="' + escapeHtml(list + "?series=" + encodeURIComponent(m.series)) + '">' + escapeHtml(series) + '</a>']
    ].concat(origin.from ? [["Origin" + mark, escapeHtml(origin.from) + (origin.inAnime === false ? ' <span class="origin-flag">' + escapeHtml(origin.flag || "Not in the anime") + '</span>' : '')]] : [], [
      ["Type", escapeHtml(m.type)],
      [later ? "First release" : "Release", escapeHtml(releaseLabel(launch.date) || "Not known")]
    ]);
    if (m.ja) rows.push(["Japanese name", '<span lang="ja">' + escapeHtml(m.ja) + '</span>']);
    if (itemNumber(m)) rows.push(["Tamashii item", sourceLink(m.product, "#" + itemNumber(m))]);
    if (m.runs) rows.push(["Other shipments", m.runs.map(function (run) {
      return sourceLink("https://tamashiiweb.com/item/" + run.item + "/", releaseLabel(run.date) + " · #" + run.item);
    }).join("<br>")]);
    if (manualNumber(m)) rows.push(["Manual JAN", sourceLink(m.pdf, manualNumber(m))]);
    if (launch.yen !== m.msrp) rows.push(["Launch price", priceLabel(launch.yen)]);
    if (later) rows.push(["Later release", escapeHtml(releaseLabel(m.release))]);
    rows.push([launch.yen !== m.msrp ? "Current list in Japan" : "List price in Japan", priceLabel(m.msrp)]);
    var after = afterHtml(m, ctx.money);
    if (after) rows.push([AFTER_TAG, after.price + ' ' + after.gap]);
    var action;
    if (m.pdf) {
      var external = isExternal(m.pdf);
      action = '<a class="link-btn primary" href="' + escapeHtml(asset(ctx.root, m.pdf)) + '" target="_blank" rel="noopener noreferrer">' +
        (external ? ICON_OPEN : ICON_DOWNLOAD) + '<span>' + (external ? "Open the manual (PDF)" : "Download the manual (PDF)") + '</span></a>';
    } else if (m.manualPhotos || m.guide) {
      action = manualLinksHtml(m, ctx);
    } else {
      action = '<p class="manual-status is-' + status + '">' + (status === "upcoming" ? (isFuture(m.release, ctx.today) ? "Upcoming release" : "Scheduled this month · exact day unconfirmed") : STATUS_TEXT[status]) + '</p>';
    }
    var help = "";
    // "nopdf" is a page with no date to go by: the release may not be out yet.
    if (status === "missing" || (status === "nopdf" && (m.guide || beforeTamashiiManuals(m)))) {
      help = sourceHelp(m);
    }
    // The manual comes before the facts: on a phone it has to be on the first screen.
    return (!hasManual(m) ? collectorLinksHtml(ctx.references) : '') + '<div class="release-actions">' + action +
        (m.product ? '<a class="link-btn" href="' + escapeHtml(m.product) + '" target="_blank" rel="noopener noreferrer">' + ICON_OPEN + '<span>' + escapeHtml(m.productLabel || "Tamashii Web") + '</span></a>' : '') +
        (m.mfc ? '<a class="link-btn" href="https://myfigurecollection.net/item/' + escapeHtml(m.mfc) + '" target="_blank" rel="noopener noreferrer">' + ICON_OPEN + '<span>MyFigureCollection</span></a>' : '') +
      '</div>' + (hasManual(m) ? collectorLinksHtml(ctx.references) : '') + help + '<dl class="release-facts">' +
        rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join("") +
      '</dl>';
  }

  // ---------- ABOUT THE MECH ----------
  // The weapons its wiki lists against what comes in this set. Rows are
  // [weapon, answer, class, release that sells it]. See js/mechs-data.js for the fields.
  function weaponRows(m) {
    var mechs = root.MECHS || {}, mech = mechs[m.design], set = (root.SET_CONTENTS || {})[m.name];
    if (!mech || !set || set.table === false) return [];
    if (typeof mech.weapons === "string") mech = mechs[mech.weapons];
    function listed(field, weapon) { return (set[field] || []).indexOf(weapon) !== -1; }
    var full = set.from !== "photos" && !set.partial;
    return mech.weapons.map(function (w) {
      if (listed("has", w)) return set.from === "photos" ? [w, "In Bandai's photos", "is-in"] : [w, "Yes", "is-in"];
      if (listed("parts", w)) return [w, "Parts to build it", "is-in"];
      if ((set.separate || {})[w]) return [w, "Sold separately", "", set.separate[w]];
      return full && !listed("unsure", w) ? [w, "No", ""] : [w, "Not confirmed", ""];
    }).concat((set.also || []).map(function (w) {
      return [w, set.from === "photos" ? "In Bandai's photos" : "Yes", "is-in"];
    }), Object.keys(set.modes || {}).map(function (w) {
      return [w, "Uses " + set.modes[w], "is-in"];
    }), set.body === false ? [] : (mech.builtIn || []).map(function (w) { return [w, "Built in", ""]; }));
  }
  function mechHtml(m, ctx) {
    var mech = (root.MECHS || {})[m.design];
    if (!mech) return "";
    var rows = weaponRows(m), set = (root.SET_CONTENTS || {})[m.name] || {};
    var contents = !rows.length ? ""
      : set.from === "manual" ? sourceLink(m.manualPhotos ? m.manualPhotos.pages[0].url : asset(ctx.root, m.pdf), "Bandai's manual")
      : set.from === "page" ? sourceLink(set.url || m.product, m.productLabel || (set.url ? "Bandai's announcement" : "Bandai's product page"))
      : sourceLink(m.product, "Bandai's photos");
    return '<section id="overview" class="release-section mech-about"><div class="section-head"><div><h2>About the ' + escapeHtml(mech.what || "mech") + '</h2></div></div>' +
      '<div class="mech-body' + (rows.length ? '' : ' is-text') + '"><div>' +
        [mech.intro, m.note].filter(Boolean).map(function (text) { return '<p class="release-about">' + escapeHtml(text) + '</p>'; }).join("") +
        '<p class="release-sources">Sources: ' + ((m.origin || {}).links || []).map(function (l) { return sourceLink(l.url, l.label); }).join(", ") +
          (contents ? '. Set contents: ' + contents : '') + '.</p></div>' +
      (rows.length ? '<table><thead><tr><th scope="col">Known weapons</th><th scope="col">In the set</th></tr></thead><tbody>' +
        rows.map(function (r, i) {
          var heading = '<tr><th scope="row">' + escapeHtml(r[0]) + '</th>';
          if (!r[3]) return heading + '<td' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + escapeHtml(r[1]) + '</td></tr>';
          // A pack can supply several consecutive weapons. Name and link it once.
          if (i && rows[i - 1][3] === r[3]) return heading + '</tr>';
          var span = 1;
          while (rows[i + span] && rows[i + span][3] === r[3]) span++;
          return heading + '<td class="weapon-set" rowspan="' + span + '"><span>' + escapeHtml(r[1]) + '</span>' +
            '<a href="' + escapeHtml(manualUrl(r[3], ctx)) + '">' + escapeHtml(r[3]) + '</a></td></tr>';
        }).join("") + '</tbody></table>' : '') + '</div></section>';
  }

  // ---------- PRICE CHECK ----------
  // What shops asked for this release, and what one shop paid for it, on the
  // day in PRICE_CHECK. These are not completed sales, and the text says so.
  var CONDITIONS = { "new": "New", "": "Condition not stated", used: "Pre-owned", preorder: "Pre-order" };
  function yenOf(price, info) {
    return price.currency === "USD" ? price.amount * info.jpyPerUsd : price.amount;
  }
  function signed(ratio) {
    var pct = Math.round(Math.abs(ratio) * 100) || Math.round(Math.abs(ratio) * 10000) / 100;
    return pct ? (ratio < 0 ? "\u2212" : "+") + pct + "%" : "0%";
  }
  function versusList(yen, m) { return m.msrp ? signed(yen / m.msrp - 1) : ""; }
  function lowestOffer(prices, condition, info) {
    return (prices.offers || []).reduce(function (best, offer) {
      if (offer.condition !== condition || !(offer.amount > 0)) return best;
      return !best || yenOf(offer, info) < yenOf(best, info) ? offer : best;
    }, null);
  }
  // The cheapest one on sale against list price: new if there is one, else pre-owned.
  function marketGap(m) {
    var info = root.PRICE_CHECK;
    if (!info || !m.msrp || !m.prices) return null;
    var offer = lowestOffer(m.prices, "new", info) || lowestOffer(m.prices, "used", info);
    if (!offer) return null;
    var amount = Math.round(yenOf(offer, info));
    return { offer: offer, used: offer.condition === "used", yen: amount, ratio: amount / m.msrp - 1 };
  }
  // Every aftermarket price is written the same way: this tag, the price, and
  // how far it is from list price. A list price never carries the tag.
  var AFTER_TAG = '<span class="after-tag">Shop ask</span>';
  function afterHtml(m, money) {
    var gap = marketGap(m);
    if (!gap) return null;
    var price = priceView(gap.offer.amount, gap.offer.currency, false, money);
    var what = "Cheapest " + (gap.used ? "pre-owned" : "new") + " one on sale against list price, " + dayLabel(root.PRICE_CHECK.checked);
    return { price: '<span class="msrp-value">' + escapeHtml(price.original) + '</span>' +
      (price.converted ? ' <span class="msrp-conv">' + escapeHtml(price.text) + '</span>' : ''), gap: '<span class="price-gap ' + (gap.ratio > 0 ? "is-over" : "is-under") + '" title="' + what + '">' + signed(gap.ratio) + (gap.used ? " used" : "") + '</span>' };
  }
  function pricesHtml(m, ctx) {
    var info = root.PRICE_CHECK, p = m.prices;
    if (!info || !p) return "";
    var order = ["new", "", "used", "preorder"];
    var offers = (p.offers || []).slice().sort(function (a, b) {
      return order.indexOf(a.condition) - order.indexOf(b.condition) || yenOf(a, info) - yenOf(b, info);
    });
    var pays = (p.buyback || []).slice().sort(function (a, b) { return a.amount - b.amount; });
    function link(shop, page) {
      return '<a href="' + escapeHtml(info.shops[shop].url + page) + '" target="_blank" rel="noopener noreferrer nofollow">' + escapeHtml(info.shops[shop].name) + '</a>';
    }
    function row(what, where, price) {
      var view = priceView(price.amount, price.currency || "JPY", false, ctx.money);
      return '<tr><th scope="row">' + what + '<span>' + where + '</span></th><td><span class="msrp-value">' + escapeHtml(view.original) + '</span>' +
        (view.converted ? ' <span class="msrp-conv">' + escapeHtml(view.text) + '</span>' : '') + '</td><td>' + versusList(Math.round(yenOf(price, info)), m) + '</td></tr>';
    }
    return '<section id="prices" class="release-section price-check"><div class="section-head"><div><h2>Aftermarket prices</h2>' +
      '<p>Shop prices on ' + dayLabel(info.checked) + '</p></div></div>' +
      '<table><thead><tr><th scope="col">Shop</th><th scope="col">Price</th><th scope="col">Against list price</th></tr></thead><tbody>' +
        offers.map(function (o) { return row(CONDITIONS[o.condition], link(o.shop, o.page), o); }).join("") +
        pays.map(function (b) { return row("Shop pays you", link("netoff", b.page), b); }).join("") +
      '</tbody></table></section>';
  }

  // Everything under it. ctx also needs { manuals, alternatives, altLinks }.
  function releaseMoreHtml(m, ctx) {
    var related = relatedReleases(m, ctx.manuals);
    var parts = partsFor(m, ctx.alternatives, ctx.altLinks);
    function section(id, title, note, cards, kind) {
      return '<section id="' + id + '" class="release-section"><div class="section-head"><div><h2>' + title + '</h2>' +
        (note ? '<p>' + note + '</p>' : '') + '</div></div><div class="grid' + (kind || "") + '">' + cards.join("") + '</div></section>';
    }
    function releases(list) {
      return list.map(function (o) { return manualCardHtml(o, ctx); });
    }
    var fitNote = "Check the product page for compatible editions.";
    return mechHtml(m, ctx) + pricesHtml(m, ctx) + (parts.length ? section("parts", "MB Alternatives", "From other makers. Check the fit status before you buy.",
        parts.map(function (a) { return altCardHtml(a, ctx); }), " alt-list") : "") +
      (related.sets.length ? section("option-sets", "Related option sets", fitNote, releases(related.sets)) : "") +
      (related.figures.length ? section("figures", "Related figures", fitNote, releases(related.figures)) : "") +
      (related.versions.length ? section("versions", "Other versions", "", releases(related.versions)) : "");
  }

  // ---------- GROUPS ----------
  // by: "type" | "brand" | "figure". Returns [{ title, note, site, siteLabel, items }].
  // A part for two figures shows under both.
  function groupAlternatives(list, by, brands) {
    var groups = [];
    function add(title, a) {
      var g = groups.filter(function (x) { return x.title === title; })[0];
      if (!g) groups.push(g = { title: title, items: [] });
      g.items.push(a);
    }
    var last = { "Maker not stated": 1, "Any 1/100": 1 };
    list.forEach(function (a) {
      if (by === "brand") add(a.brand || "Maker not stated", a);
      else if (by === "figure") (a.figures && a.figures.length ? a.figures : ["Any 1/100"]).forEach(function (f) { add(f, a); });
      else add({ Expansion: "Expansion sets", Weapon: "Weapons", Part: "Replacement parts" }[a.category] || a.category, a);
    });
    if (by === "type") {
      var order = ["Expansion sets", "Weapons", "Replacement parts"];
      groups.sort(function (x, y) { return order.indexOf(x.title) - order.indexOf(y.title); });
    } else {
      groups.sort(function (x, y) {
        return (last[x.title] || 0) - (last[y.title] || 0) ||
          y.items.length - x.items.length || x.title.localeCompare(y.title, "en");
      });
    }
    if (by === "brand") groups.forEach(function (g) {
      var b = (brands || []).filter(function (x) { return x.name === g.title; })[0];
      if (b) { g.note = b.makes + (b.country ? " Based in " + b.country + "." : ""); g.site = b.site; g.siteLabel = b.siteLabel; }
    });
    return groups;
  }
  function alternativesHtml(list, by, ctx, brands) {
    if (by === "none") return list.map(function (a) { return altCardHtml(a, ctx); }).join("\n");
    var drawn = {};
    return groupAlternatives(list, by, brands).map(function (g) {
      return '<div class="group-head"><h2>' + escapeHtml(g.title) + ' <span class="maker-count">' + g.items.length + '</span></h2>' +
        (g.note || g.site ? '<p>' + escapeHtml(g.note || "") + siteLink(g) + '</p>' : '') + '</div>\n' +
        g.items.map(function (a) {
          var again = drawn[a.name];
          drawn[a.name] = true;
          return altCardHtml(a, { root: ctx.root, money: ctx.money, noId: again });
        }).join("\n");
    }).join("\n");
  }
  function siteLink(b) {
    return b.site ? ' <a href="' + escapeHtml(b.site) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(b.siteLabel || "Official site") + '</a>' : "";
  }

  // Each comparison has one observation per released figure, regardless of how
  // many shops listed it. A missing quote stays missing, never zero or imputed.
  function insightFigures(manuals, check) {
    var released = manuals.filter(function (m) {
      return !isOptionSet(m) && m.msrp > 0 && releaseKey(m.release) && !isFuture(m.release, check.checked);
    });
    return sortManuals(released, "name").map(function (m) {
      var prices = m.prices || {};
      function low(condition) {
        var quote = lowestOffer(prices, condition, check);
        return quote ? Math.round(yenOf(quote, check)) : null;
      }
      var bids = prices.buyback || [];
      return {
        name: m.name, series: m.series, list: m.msrp, image: m.image ? thumbUrl(m.image) : "",
        fresh: low("new"), used: low("used"),
        bid: bids.length ? Math.max.apply(null, bids.map(function (b) { return b.amount; })) : null
      };
    });
  }

  function quoteStats(figures, key) {
    var quoted = figures.filter(function (f) { return f[key] > 0; });
    if (!quoted.length) return null;
    function median(nums) {
      var mid = Math.floor(nums.length / 2);
      return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
    }
    function ascending(a, b) { return a - b; }
    var ratios = quoted.map(function (f) { return f[key] / f.list - 1; }).sort(ascending);
    var gains = quoted.map(function (f) { return f[key] - f.list; }).sort(ascending);
    return { count: quoted.length, median: median(ratios), change: Math.round(median(gains)), low: ratios[0], high: ratios[ratios.length - 1] };
  }

  function yen(v) { return formatMoney(Math.round(v), "JPY"); }
  function difference(v) { return (v < 0 ? "−" : v > 0 ? "+" : "") + yen(Math.abs(v)); }
  function trend(v) { return v > 0 ? "is-up" : v < 0 ? "is-down" : ""; }
  function seriesEstimate(list, stats) {
    return stats && stats.count >= 3 ? Math.round(list * (1 + stats.median)) : null;
  }

  function seriesRowsHtml(series, key, sort, rootPath) {
    var rows = Object.keys(series).map(function (id) {
      return { id: id, name: series[id].name, stats: series[id][key] };
    });
    rows.sort(function (a, b) {
      var names = a.name.localeCompare(b.name, "en");
      if (sort === "name") return names;
      var x = a.stats, y = b.stats;
      if (!x || !y) return Number(!x) - Number(!y) || names;
      if (sort === "count") return y.count - x.count || names;
      return (x.median - y.median) * (sort === "asc" ? 1 : -1) || names;
    });
    return rows.map(function (row) {
      var s = row.stats;
      var name = '<th scope="row"><a href="' + rootPath + 'metal-build/?series=' + encodeURIComponent(row.id) + '">' + escapeHtml(row.name) + '</a></th>';
      if (!s) return '<tr>' + name + '<td>0</td><td colspan="3" class="no-quotes">No comparison</td></tr>';
      var range = s.count === 1 ? "Single figure" : signed(s.low) + " to " + signed(s.high);
      var unit = s.count === 1 ? " figure" : " figures";
      return '<tr>' + name + '<td>' + s.count + '<span class="quote-unit">' + unit + '</span></td><td class="series-change ' + trend(s.median) + '">' + signed(s.median) +
        '</td><td>' + difference(s.change) + '</td><td>' + range + '</td></tr>';
    }).join("");
  }

  // Static country presets for the existing illustrative import examples.
  function importTotal(price, shipping, tax) {
    var base = price + shipping;
    return tax ? base * (1 + (base > tax.over ? tax.duty : 0)) * (1 + tax.vat) : base;
  }

  // A what-if sale, not a price prediction. All inputs are whole yen except
  // the percentage fee. Round fees and break-even up to the next whole yen.
  function outlook(model, c) {
    if (![c.pay, c.sale, c.shipping, c.expenses].every(function (n) {
      return Number.isSafeInteger(n) && n >= 0 && n <= 999999999;
    }) || !c.pay || !c.sale || !Number.isFinite(c.fee) || c.fee < 0 || c.fee > 99) return null;
    var bp = Math.round(c.fee * 100);
    var cost = Math.round(importTotal(c.pay, c.shipping, model.tax[c.to]));
    var fees = Math.ceil(c.sale * bp / 10000);
    var net = c.sale - fees - c.expenses;
    return {
      cost: cost, tax: cost - c.pay - c.shipping, fees: fees, net: net, gain: net - cost,
      breakEven: Math.ceil((cost + c.expenses) * 10000 / (10000 - bp))
    };
  }

  function outlookHtml(model, c, money) {
    var o = outlook(model, c);
    if (!o) return '<p>Enter positive purchase and sale prices, nonnegative costs and a fee between 0% and 99%.</p>';
    function local(v) {
      var view = priceView(Math.abs(v), "JPY", false, money);
      return view.converted ? '<span class="msrp-conv">' + escapeHtml(v < 0 ? view.text.replace("≈ ", "≈ −") : view.text) + '</span>' : "";
    }
    function row(label, value) {
      return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
    }
    var f = c.figure;
    var gap = Math.abs(o.breakEven - f.list) * 100 / f.list;
    var comparison = o.breakEven === f.list ? 'Break-even matches list price. ' :
      'Break-even is ' + (gap < 1 ? 'less than 1%' : 'about ' + Math.round(gap) + '%') + (o.breakEven > f.list ? ' above' : ' below') + ' list. ';
    var reference = f.sold || f.used;
    if (reference) {
      var delta = o.breakEven - reference;
      var label = f.sold ? 'the median winning bid' : 'the lowest used ask';
      comparison += delta ? 'That’s ' + yen(Math.abs(delta)) + (delta > 0 ? ' above ' : ' below ') + label + '.' : 'That matches ' + label + '.';
    } else comparison += 'No used listing was recorded.';
    return '<div class="outlook-summary"><div><p>Break-even sale price</p><strong>' + yen(o.breakEven) + '</strong>' + local(o.breakEven) + '</div>' +
      '<div><p>Net gain or loss</p><strong data-gain class="' + trend(o.gain) + '">' + difference(o.gain) + '</strong>' + local(o.gain) + '</div></div>' +
      '<p class="outlook-comparison">' + comparison + '</p>' +
      '<dl class="outlook-costs">' + row("Purchase + shipping + tax", yen(o.cost)) +
      (c.to ? row("Estimated tax included", yen(o.tax)) : "") +
      row("Sale fees + other selling costs", yen(o.fees + c.expenses)) +
      row("Sale proceeds after fees and costs", yen(o.net)) + row("Return on total cost", signed(o.gain / o.cost)) + '</dl>' +
      '<div class="outlook-quotes"><h3>Price references <span>vs. list ' + yen(f.list) + '</span></h3><dl>' +
      [["sold", "Auction median (" + f.sales + ")"], ["fresh", "New asking price"], ["used", "Used asking price"], ["bid", "Shop buyback"]].map(function (pair) {
        var v = f[pair[0]];
        return row(pair[1], v ? yen(v) + ' <span class="' + trend(v - f.list) + '">' + signed(v / f.list - 1) + '</span>' : pair[0] === "sold" ? "Under 3 sales" : "No quote");
      }).join("") + '</dl><a href="' + escapeHtml(c.history) + '">See release history →</a></div>';
  }

  function scenarioRowsHtml(model, c) {
    return [-20, 0, 10, 20, 30, 50, 100].map(function (pct) {
      var sale = Math.round(c.figure.list * (100 + pct) / 100);
      var o = outlook(model, Object.assign({}, c, { sale: sale }));
      return '<tr><th scope="row">' + signed(pct / 100) + '</th><td>' + yen(sale) + '</td><td class="' + trend(o.gain) + '">' +
        difference(o.gain) + '</td><td>' + signed(o.gain / o.cost) + '</td></tr>';
    }).join("");
  }

  root.MechRender = {
    scenarioRowsHtml: scenarioRowsHtml, seriesEstimate: seriesEstimate,
    insightFigures: insightFigures, quoteStats: quoteStats, seriesRowsHtml: seriesRowsHtml, importTotal: importTotal,
    outlook: outlook, outlookHtml: outlookHtml, marketGap: marketGap, AFTER_TAG: AFTER_TAG, ICON_ZOOM: ICON_ZOOM, ICON_OPEN: ICON_OPEN, signed: signed,
    alternativesHtml: alternativesHtml, siteLink: siteLink,
    escapeHtml: escapeHtml, normalize: normalize, matches: matches, matchesLoosely: matchesLoosely, slug: slug, plural: plural,
    tagClass: tagClass, isExternal: isExternal, asset: asset, thumbUrl: thumbUrl, largeUrl: largeUrl,
    shippingSchedule: shippingSchedule, lookupRelease: lookupRelease, itemNumber: itemNumber, manualNumber: manualNumber, weaponRows: weaponRows, scheduled: scheduled,
    releaseLabel: releaseLabel, releaseKey: releaseKey, todayKey: todayKey, isFuture: isFuture,
    hasManual: hasManual, manualStatus: manualStatus, STATUS_TEXT: STATUS_TEXT, sortManuals: sortManuals,
    formatMoney: formatMoney, convert: convert, roundConverted: roundConverted, priceView: priceView,
    saveKey: saveKey, saveButtonHtml: saveButtonHtml,
    manualCardHtml: manualCardHtml, altCardHtml: altCardHtml, partUrl: partUrl, manualUrl: manualUrl,
    VENDOR_ICONS: VENDOR_ICONS, vendorFromUrl: vendorFromUrl, vendorLabel: vendorLabel,
    forMetalBuild: forMetalBuild, madeForLabel: madeForLabel, categoryLabel: categoryLabel, ALT_STATUSES: ALT_STATUSES, KIT_STATUS: KIT_STATUS, altStatusOf: altStatusOf, fitConfirmed: fitConfirmed, intendedFor: intendedFor, relatedLabel: relatedLabel, manualBadge: manualBadge,
    relatedReleases: relatedReleases, partsFor: partsFor, isOptionSet: isOptionSet, beforeTamashiiManuals: beforeTamashiiManuals,
    releaseInfoHtml: releaseInfoHtml, releaseMoreHtml: releaseMoreHtml,
    statusBadge: statusBadge, altPrice: altPrice, dayLabel: dayLabel
  };
})(typeof window !== "undefined" ? window : globalThis);
