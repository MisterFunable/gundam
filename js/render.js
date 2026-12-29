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
      .every(function (word) { return hay.indexOf(" " + word) !== -1; });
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

  // "has" a PDF, "upcoming" (no PDF, not out yet) or "missing" (out, no PDF
  // found). With no date to compare against, as in the generated pages, an
  // entry without a PDF is just "nopdf": those pages must not change by the day.
  function manualStatus(m, today) {
    if (m.pdf) return "has";
    if (!today) return "nopdf";
    return isFuture(m.release, today) ? "upcoming" : "missing";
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

  // Where the design comes from: the work on the closed line, a short preview
  // and its sources inside.
  function originHtml(m) {
    var o = m.origin;
    if (!o) return "";
    return '<details class="origin"><summary><span class="origin-label">Origin</span> ' + escapeHtml(o.from) +
        (o.inAnime === false ? ' <span class="origin-flag">Not in the anime</span>' : '') + '</summary>' +
      '<p>' + escapeHtml(o.about) + (m.note ? ' ' + escapeHtml(m.note) : '') + '</p>' +
      '<ul>' + o.links.map(function (l) {
        return '<li><a href="' + escapeHtml(l.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(l.label) + '</a></li>';
      }).join("") + '</ul></details>';
  }

  // ctx: { root, today, altLinks, money }
  function manualCardHtml(m, ctx) {
    ctx = ctx || {};
    var status = manualStatus(m, ctx.today);
    var mediaHtml = m.image
      ? '<button type="button" class="card-media" data-zoom-name="' + escapeHtml(m.name) + '" data-zoom="' + escapeHtml(asset(ctx.root, m.image)) + '" aria-label="Zoom image of ' + escapeHtml(m.name) + '">' + cardImg(m.image, "Metal Build " + m.name, ctx) + '</button>'
      : '<div class="card-media no-image" aria-hidden="true">No photo yet</div>';

    var actionHtml;
    if (status === "has") {
      var external = isExternal(m.pdf);
      actionHtml =
        '<a class="link-btn primary" href="' + escapeHtml(asset(ctx.root, m.pdf)) + '" target="_blank" rel="noopener noreferrer" aria-label="' + (external ? "View manual" : "Download PDF") + ' for ' + escapeHtml(m.name) + '">' +
          (external ? ICON_OPEN : ICON_DOWNLOAD) + '<span>' + (external ? "View manual" : "Download PDF") + '</span>' +
        '</a>';
    } else {
      actionHtml = '<p class="manual-status is-' + status + '">' + STATUS_TEXT[status] + '</p>';
    }

    var alts = (ctx.altLinks || {})[m.name];
    var altHtml = "";
    if (alts && alts.length) {
      altHtml = '<div class="alt-inline"><strong>MB Alternatives</strong>' +
        alts.map(function (a) {
          return '<a href="' + escapeHtml(partUrl(a, ctx)) + '">' + escapeHtml(a) + '</a>';
        }).join("") +
        '</div>';
    }

    var release = releaseLabel(m.release);
    var releaseHtml = release ? '<span class="tag tag-date">' + escapeHtml(release) + '</span>' : "";

    // Bandai's Japanese list price, with an estimate beside it when the
    // reader has picked another currency.
    var price = priceView(m.msrp, "JPY", false, ctx.money);
    var priceHtml = "";
    if (price) {
      priceHtml = '<div class="card-msrp"><span class="msrp-label">List price in Japan</span> ' +
        '<span class="msrp-value">' + escapeHtml(price.original) + '</span>' +
        (price.converted ? ' <span class="msrp-conv">' + escapeHtml(price.text) + '</span>' : '') +
        '</div>';
    }

    var productHtml = m.product
      ? '<a class="card-source" href="' + escapeHtml(m.product) + '" target="_blank" rel="noopener noreferrer" aria-label="Tamashii product page for ' + escapeHtml(m.name) + '">Tamashii product page</a>'
      : "";

    return (
      '<article class="card manual-card' + (status === "has" ? "" : " is-pending") + '" id="m-' + slug(m.name) + '">' +
        mediaHtml +
        '<div class="card-body">' +
          '<h3 class="card-name"><a href="' + escapeHtml(manualUrl(m.name, ctx)) + '">' + escapeHtml(m.name) + '</a></h3>' +
          '<div class="card-meta">' +
            (m.series ? '<span class="tag ' + tagClass("series", m.series) + '">' + escapeHtml((ctx.seriesNames || {})[m.series] || m.series) + '</span>' : '') +
            (m.type ? '<span class="tag ' + tagClass("type", m.type) + '">' + escapeHtml(m.type) + '</span>' : '') +
            releaseHtml +
          '</div>' +
          originHtml(m) +
          priceHtml +
          altHtml +
          '<div class="card-actions">' + actionHtml + '</div>' +
          productHtml +
        '</div>' +
      '</article>'
    );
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
    var alt = a.name + (a.brand ? " by " + a.brand : "");
    var mediaHtml = a.image
      ? '<div class="card-media">' + cardImg(a.image, alt, ctx) + '</div>'
      : '<div class="card-media no-image" aria-hidden="true">' + escapeHtml(a.category || "ALT") + '</div>';


    var price = altPrice(a, ctx.money);
    var priceHtml = price
      ? '<span class="card-price"' + (price.converted ? ' title="Seen at ' + escapeHtml(price.original) + '. Converted at a current exchange rate."' : '') + '>' + escapeHtml(price.text) + '</span>'
      : '<span class="card-price is-unknown">No price yet</span>';

    var vk = vendorFromUrl(a.url);
    var label = vk === "generic" ? vendorLabel(vk) : "View on " + vendorLabel(vk);
    var linkHtml = a.url
      ? '<div class="card-actions">' +
          '<a class="link-btn primary" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener noreferrer nofollow" aria-label="' + escapeHtml(label) + ': ' + escapeHtml(a.name) + '">' +
            VENDOR_ICONS[vk] +
            '<span>' + escapeHtml(label) + '</span>' +
          '</a>' +
        '</div>'
      : (a.vendor ? '<p class="listing-gone">The ' + escapeHtml(a.vendor) + ' listing is gone.</p>' : "");

    // The long text and the manual links are in the page for readers without
    // JavaScript and for search engines. With JavaScript they move to the dialog.
    var related = (a.compatibleWith || []);
    var moreHtml = "";
    var seen = price && dayLabel(a.priceSeen)
      ? "Price seen " + dayLabel(a.priceSeen) + (a.vendor ? " on " + a.vendor : "") + ". " : "";
    var facts = seen + (a.assembly ? "Assembly: " + String(a.assembly).toLowerCase() + "." : "");
    if (a.description || related.length || facts) {
      moreHtml = '<div class="card-more">' +
        (a.description ? '<p>' + escapeHtml(a.description) + '</p>' : '') +
        (facts ? '<p>' + escapeHtml(facts) + '</p>' : '') +
        (related.length
          ? '<p>' + "Goes with: " +
            related.map(function (n) {
              return '<a href="' + escapeHtml(manualUrl(n, ctx)) + '">' + escapeHtml(n) + '</a>';
            }).join(", ") + '</p>'
          : '') +
        '</div>';
    }

    return (
      '<article class="card alt-card"' + (ctx.noId ? '' : ' id="p-' + slug(a.name) + '"') + '>' +
        mediaHtml +
        '<div class="card-body">' +
          '<h3 class="card-name"><a class="card-link" href="' + escapeHtml(partUrl(a.name, ctx)) + '" data-part="' + escapeHtml(a.name) + '">' + escapeHtml(a.name) + '</a></h3>' +
          '<div class="card-maker">' + escapeHtml([a.brand || "Maker not stated", a.code].filter(Boolean).join(" · ")) + '</div>' +
          ((a.figures || []).length ? '<div class="card-for">For ' + escapeHtml(a.figures.join(", ").replace("Any 1/100", "any 1/100 kit")) + '</div>' : '') +
          '<div class="card-meta">' +
            (a.category ? '<span class="tag">' + escapeHtml(categoryLabel(a.category)) + '</span>' : '') +
            '<span class="tag' + (forMetalBuild(a) ? ' tag-mb' : '') + '">' + (forMetalBuild(a) ? "Sold for Metal Build" : "Sold for 1/100 kits") + '</span>' +
            priceHtml +
            statusBadge(a) +
          '</div>' +
          (a.notes ? '<div class="card-notes">' + escapeHtml(a.notes) + '</div>' : '') +
          moreHtml +
          linkHtml +
        '</div>' +
      '</article>'
    );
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
    var text = " " + normalize(m.name).replace(/[()]/g, " ").replace(/\s+/g, " ") + " ";
    return manuals.reduce(function (best, other) {
      if (isOptionSet(other) || other.series !== m.series) return best;
      var key = figureKey(other.name);
      return key.length > best.length && text.indexOf(" " + key + " ") !== -1 ? key : best;
    }, "");
  }
  // Worked out from the names alone, newest first:
  // { versions, sets (for a figure), figures (for an option set) }.
  function relatedReleases(m, manuals) {
    var key = figureKey(m.name);
    var others = sortManuals(manuals.filter(function (o) { return o !== m && o.series === m.series; }), "newest");
    var named = isOptionSet(m) ? namedFigure(m, manuals) : "";
    return {
      versions: others.filter(function (o) { return isOptionSet(o) === isOptionSet(m) && figureKey(o.name) === key; }),
      sets: isOptionSet(m) ? [] : others.filter(function (o) { return isOptionSet(o) && namedFigure(o, manuals) === key; }),
      figures: named ? others.filter(function (o) { return !isOptionSet(o) && figureKey(o.name) === named; }) : []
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

  // The column beside the photo. ctx: { root, today, seriesNames, money }
  function releaseInfoHtml(m, ctx) {
    var status = manualStatus(m, ctx.today);
    var series = (ctx.seriesNames || {})[m.series] || m.series;
    var list = (ctx.root || "") + "metal-build/";
    var price = priceView(m.msrp, "JPY", false, ctx.money);
    var origin = m.origin || {};
    var links = origin.links || [];
    // What to expect from the design first, then what sets this release apart.
    var about = [origin.about, m.note].filter(Boolean).map(function (text) {
      return '<p class="release-about">' + escapeHtml(text) + '</p>';
    }).join("");
    var sources = links.length
      ? '<p class="release-sources">Read more: ' + links.map(function (l) {
          return '<a href="' + escapeHtml(l.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(l.label) + '</a>';
        }).join(", ") + '</p>'
      : "";
    var rows = [
      ["Series", '<a href="' + escapeHtml(list + "?series=" + encodeURIComponent(m.series)) + '">' + escapeHtml(series) + '</a>']
    ].concat(origin.from ? [["Origin", escapeHtml(origin.from)]] : [], [
      ["Type", escapeHtml(m.type)],
      ["Release", escapeHtml(releaseLabel(m.release) || "Not known")],
      ["List price in Japan", price
        ? '<span class="msrp-value">' + escapeHtml(price.original) + '</span>' +
          (price.converted ? ' <span class="msrp-conv">' + escapeHtml(price.text) + '</span>' : '')
        : "Not known"]
    ]);
    var action;
    if (status === "has") {
      var external = isExternal(m.pdf);
      action = '<a class="link-btn primary" href="' + escapeHtml(asset(ctx.root, m.pdf)) + '" target="_blank" rel="noopener noreferrer">' +
        (external ? ICON_OPEN : ICON_DOWNLOAD) + '<span>' + (external ? "Open the manual (PDF)" : "Download the manual (PDF)") + '</span></a>';
    } else {
      action = '<p class="manual-status is-' + status + '">' + (status === "upcoming" ? "Not out yet, so no manual" : STATUS_TEXT[status]) + '</p>';
    }
    var help = "";
    // "nopdf" is a page with no date to go by: the release may not be out yet.
    if (status === "missing" || (status === "nopdf" && beforeTamashiiManuals(m))) {
      help = '<p class="release-help">' +
        (beforeTamashiiManuals(m) ? "Tamashii Web only hosts manuals from April 2022 on, and this one is older. " : "") +
        'If you have a scan or know where one is, <a href="https://www.instagram.com/mechenable/" target="_blank" rel="noopener noreferrer">message me on Instagram</a> or <a href="https://github.com/MisterFunable/gundam/issues" target="_blank" rel="noopener noreferrer">open an issue on GitHub</a>.</p>';
    }
    // The manual comes before the facts: on a phone it has to be on the first screen.
    return about + '<div class="release-actions">' + action +
        (m.product ? '<a class="link-btn" href="' + escapeHtml(m.product) + '" target="_blank" rel="noopener noreferrer">' + ICON_OPEN + '<span>Tamashii product page</span></a>' : '') +
      '</div>' + help + '<dl class="release-facts">' +
        rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join("") +
      '</dl>' + sources;
  }

  // ---------- PRICE CHECK ----------
  // What shops asked for this release, and what one shop paid for it, on the
  // day in PRICE_CHECK. These are not completed sales, and the text says so.
  var CONDITIONS = { "new": "New", "": "Condition not stated", used: "Pre-owned", preorder: "Pre-order" };
  function yenOf(price, info) {
    return price.currency === "USD" ? price.amount * info.jpyPerUsd : price.amount;
  }
  function versusList(yen, m) {
    if (!m.msrp) return "";
    var pct = Math.round((yen / m.msrp - 1) * 100);
    return pct === 0 ? "Same" : (pct > 0 ? "+" : "−") + Math.abs(pct) + "%";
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
    function short(price) {
      return priceView(price.amount, price.currency || "JPY", false, ctx.money).text.replace("≈ ", "≈\u00a0");
    }
    function row(what, where, price) {
      var view = priceView(price.amount, price.currency || "JPY", false, ctx.money);
      return '<tr><th scope="row">' + what + '<span>' + where + '</span></th><td><span class="msrp-value">' + escapeHtml(view.original) + '</span>' +
        (view.converted ? ' <span class="msrp-conv">' + escapeHtml(view.text) + '</span>' : '') + '</td><td>' + versusList(yenOf(price, info), m) + '</td></tr>';
    }
    // The first of each condition is the cheapest, because the list is sorted.
    function lowest(condition) {
      return offers.filter(function (o) { return o.condition === condition; })[0];
    }
    var fresh = lowest("new"), unsaid = lowest(""), used = lowest("used"), pre = lowest("preorder");
    if (fresh && unsaid && yenOf(fresh, info) <= yenOf(unsaid, info)) unsaid = null;
    var from = [[fresh, " new"], [unsaid, " with no condition stated"], [used, " pre-owned"], [pre, " on pre-order"]]
      .filter(function (x) { return x[0]; }).map(function (x) { return short(x[0]) + x[1]; });
    var lines = from.length
      ? '<p><strong>Buying:</strong> the lowest I found is ' + escapeHtml(from.join(", ")) + ', before shipping and import tax.</p>'
      : '<p><strong>Buying:</strong> none of the shops I checked had one.</p>';
    if (pays.length) {
      var ask = used || unsaid || fresh;
      var top = pays[pays.length - 1];
      var range = short(pays[0]) + (top.amount !== pays[0].amount ? " to " + short(top) : "");
      lines += '<p><strong>Selling:</strong> ' + escapeHtml(info.shops.netoff.name) + ', a shop in Japan, pays ' + escapeHtml(range) + '. ' +
        (ask && yenOf(ask, info) > top.amount
          ? 'The cheapest ' + (used ? 'pre-owned one' : 'one') + ' on sale is ' + escapeHtml(short(ask)) + ', so a fair private price is between the two.'
          : 'Take it as the least a complete one is worth.') + '</p>';
    }
    return '<section class="release-section price-check"><div class="section-head"><div><h2>Price check</h2>' +
      '<p>Checked ' + dayLabel(info.checked) + '. Asking prices and one shop\'s buying price, not completed sales.</p></div></div>' + lines +
      '<table><thead><tr><th scope="col">Shop</th><th scope="col">Price</th><th scope="col">Against list price</th></tr></thead><tbody>' +
        offers.map(function (o) { return row(CONDITIONS[o.condition], link(o.shop, o.page), o); }).join("") +
        pays.map(function (b) { return row("Shop pays you", link("netoff", b.page), b); }).join("") +
      '</tbody></table></section>';
  }

  // Everything under it. ctx also needs { manuals, alternatives, altLinks }.
  function releaseMoreHtml(m, ctx) {
    var related = relatedReleases(m, ctx.manuals);
    var parts = partsFor(m, ctx.alternatives, ctx.altLinks);
    function section(title, note, cards, kind) {
      return '<section class="release-section"><div class="section-head"><div><h2>' + title + '</h2>' +
        (note ? '<p>' + note + '</p>' : '') + '</div></div><div class="grid' + (kind || "") + '">' + cards.join("") + '</div></section>';
    }
    function releases(list) {
      return list.map(function (o) { return manualCardHtml(o, ctx); });
    }
    var byName = "Matched by name. The product page says what each set fits.";
    return pricesHtml(m, ctx) + (parts.length ? section("MB Alternatives", "Expansion sets and parts from other makers. Unverified and Compatibility not confirmed both mean nobody has confirmed the fit on a Metal Build yet.",
        parts.map(function (a) { return altCardHtml(a, ctx); }), " alt-list") : "") +
      (related.sets.length ? section("Related option sets", byName, releases(related.sets)) : "") +
      (related.figures.length ? section("Related figures", byName, releases(related.figures)) : "") +
      (related.versions.length ? section("Other versions", "", releases(related.versions)) : "");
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

  // "Will this go up or down?" on the Insights page. model is fitted by
  // tools/build-pages.mjs: what share of its list price a figure keeps at Netoff.
  // choice: { sold, line, years, newer, name, list, actual, edited }. Leave actual
  // out once the reader changes a setting: it is only true for the real figure.
  function outlook(model, choice) {
    var e = model.effects;
    var parts = [
      [{ shop: "Ordinary shops", web: "Tamashii web shop", event: "Event or store exclusive" }[choice.sold], e[choice.sold] || 0],
      [{ "00": "Gundam 00", gundam: "Other Gundam series", other: "Not a Gundam" }[choice.line], e["line-" + choice.line] || 0],
      [plural(choice.years, "year") + " since release", e.year * choice.years],
      [choice.newer ? "Newer version or reissue exists" : "No newer version or reissue", choice.newer ? e.newer : 0]
    ];
    var share = Math.exp(parts.reduce(function (sum, p) { return sum + p[1]; }, model.base));
    var ratio = share / model.typical;
    return { share: share, low: share * model.low, high: share * model.high, parts: parts,
      lean: ratio >= 1.15 ? "up" : ratio <= 0.87 ? "down" : "even" };
  }
  function outlookHtml(model, choice) {
    var o = outlook(model, choice);
    function p(share) { return Math.round(share * 100) + "%"; }
    // The bar runs from nothing to 125% of the list price.
    function x(share) { return Math.min(100, share / 1.25 * 100).toFixed(1) + "%"; }
    var yen = Math.round(o.share * choice.list / 100) * 100;
    var gap = choice.actual ? choice.actual / o.share : 0;
    return '<p class="outlook-verdict is-' + o.lean + '">' + { up: "Leans up", down: "Leans down", even: "Could go either way" }[o.lean] + '</p>' +
      '<p>Figures like this keep about <strong>' + p(o.share) + '</strong> of their list price at Netoff. About half land between ' + p(o.low) + ' and ' + p(o.high) +
      '. The middle figure keeps ' + p(model.typical) + '.</p>' +
      '<svg class="outlook-bar" width="100%" height="34" aria-hidden="true">' +
        '<rect class="bar-track" x="0" y="13" width="100%" height="8" rx="4"/>' +
        '<rect class="bar-range" x="' + x(o.low) + '" y="13" width="' + (parseFloat(x(o.high)) - parseFloat(x(o.low))).toFixed(1) + '%" height="8" rx="4"/>' +
        '<rect class="bar-typical" x="' + x(model.typical) + '" y="7" width="2" height="20"/>' +
        (choice.actual ? '<circle class="bar-actual" cx="' + x(choice.actual) + '" cy="17" r="6"/>' : '') +
        '<circle class="bar-guess" cx="' + x(o.share) + '" cy="17" r="8"/></svg>' +
      '<p class="outlook-key"><span class="key-guess">Estimate</span><span class="key-typical">Middle figure</span>' +
        (choice.actual ? '<span class="key-actual">Real price</span>' : '') + '</p>' +
      '<ul class="outlook-parts">' + o.parts.map(function (part) {
        var change = Math.round((Math.exp(part[1]) - 1) * 100);
        return '<li><span>' + escapeHtml(part[0]) + '</span><span>' + (part[1] === 0 ? "baseline" : change === 0 ? "no real change" : (change > 0 ? "+" : "\u2212") + Math.abs(change) + "%") + '</span></li>';
      }).join("") + '</ul>' +
      '<p class="outlook-real">' + (choice.actual
        ? 'Netoff really pays <strong>' + p(choice.actual) + '</strong> for ' + escapeHtml(choice.name) + ', ' +
          (gap >= 1.2 ? 'well above the estimate. Demand is my best guess for the gap.' : gap <= 0.83 ? 'well below the estimate. Weak demand is my best guess for the gap.' : 'close to the estimate.')
        : (choice.edited ? 'You changed the settings, so this is a what-if. ' : 'Netoff had no price for ' + escapeHtml(choice.name) + '. ') +
          'On a list price of \u00a5' + choice.list.toLocaleString("en") + ', the estimate is about \u00a5' + yen.toLocaleString("en") + '.') + '</p>';
  }

  root.MechRender = {
    outlook: outlook, outlookHtml: outlookHtml,
    alternativesHtml: alternativesHtml, siteLink: siteLink,
    escapeHtml: escapeHtml, normalize: normalize, matches: matches, matchesLoosely: matchesLoosely, slug: slug, plural: plural,
    tagClass: tagClass, isExternal: isExternal, asset: asset, thumbUrl: thumbUrl, largeUrl: largeUrl,
    releaseLabel: releaseLabel, releaseKey: releaseKey, todayKey: todayKey, isFuture: isFuture,
    manualStatus: manualStatus, STATUS_TEXT: STATUS_TEXT, sortManuals: sortManuals,
    formatMoney: formatMoney, convert: convert, roundConverted: roundConverted, priceView: priceView,
    manualCardHtml: manualCardHtml, originHtml: originHtml, altCardHtml: altCardHtml, partUrl: partUrl, manualUrl: manualUrl,
    VENDOR_ICONS: VENDOR_ICONS, vendorFromUrl: vendorFromUrl, vendorLabel: vendorLabel,
    forMetalBuild: forMetalBuild, madeForLabel: madeForLabel, categoryLabel: categoryLabel, ALT_STATUSES: ALT_STATUSES, KIT_STATUS: KIT_STATUS, altStatusOf: altStatusOf,
    relatedReleases: relatedReleases, partsFor: partsFor, isOptionSet: isOptionSet, beforeTamashiiManuals: beforeTamashiiManuals,
    releaseInfoHtml: releaseInfoHtml, releaseMoreHtml: releaseMoreHtml,
    statusBadge: statusBadge, altPrice: altPrice, dayLabel: dayLabel
  };
})(typeof window !== "undefined" ? window : globalThis);
