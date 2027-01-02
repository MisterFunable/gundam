// Same comparison model for the static default and the browser's shareable pairs.
(function (root) {
  const R = root.MechRender;
  const esc = R.escapeHtml;
  const list = root.MANUALS;
  const slug = m => R.slug(m.name);
  const bySlug = new Map(list.map(m => [slug(m), m]));
  const catalog = m => R.manualUrl(m.name, { root: "../" });
  const yen = amount => amount == null ? "—" : "¥" + amount.toLocaleString("en-US");
  const link = (url, label) => '<a href="' + esc(url) + '">' + esc(label) + '</a>';
  const external = (url, label) => '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(label) + ' ↗</a>';

  function pair(a, b) {
    const first = bySlug.get(a) || bySlug.get("freedom-gundam-concept-2") || list[0];
    let second = bySlug.get(b);
    if (!second || second === first) {
      const related = R.relatedReleases(first, list);
      second = related.versions[0] || list.find(other => other !== first && other.design === first.design && other.type === first.type)
        || related.figures[0] || related.sets[0] || list.find(other => other !== first && other.series === first.series)
        || list.find(other => other !== first);
    }
    return [first, second];
  }

  function markup(items, data, differences) {
    const facts = m => data.editions[slug(m)];
    function row(label, render) {
      const values = items.map(render);
      if (differences && values[0] === values[1]) return "";
      return '<div class="pair-row"><dt>' + esc(label) + '</dt>' + values.map(value => '<dd>' + value + '</dd>').join("") + '</div>';
    }
    function group(title, content) {
      return content ? '<section><h2>' + title + '</h2><dl>' + content + '</dl></section>' : "";
    }
    function figure(m) {
      return '<a class="pair-figure" href="' + catalog(m) + '"><img src="../' + esc(R.thumbUrl(m.image)) +
        '" alt="" width="260" height="260"><span>' + esc(root.MANUAL_SERIES_NAMES[m.series] || m.series) + " · " + esc(m.type) +
        '</span><strong>' + esc(m.name) + '</strong></a>';
    }
    const releases = row("Japanese name", m => m.ja ? '<span lang="ja">' + esc(m.ja) + '</span>' : "—") +
      row("Japan debut", m => R.releaseLabel(facts(m).date) + (facts(m).scheduled ? " · scheduled" : "")) +
      row("Other shipments", m => (m.runs || []).map(run =>
        external("https://tamashiiweb.com/item/" + run.item + "/", R.releaseLabel(run.date))).join("<br>") || "—") +
      row("Distribution", m => esc(facts(m).channel)) +
      row("Origin", m => esc(m.origin?.from || "—")) +
      row("Edition notes", m => esc(m.note || "—"));
    const prices = row("Launch price", m => yen(facts(m).yen)) +
      row("Catalog list", m => yen(m.msrp)) +
      row("Shop ask", m => {
        const ask = R.marketGap(m);
        return ask ? yen(ask.yen) + (ask.used ? " · used" : " · new") : "No quote";
      }) + row("Median winning bid", m => {
        const sample = facts(m).recent;
        return sample.price ? link(catalog(m) + "#history", yen(sample.price) + " · " + sample.n + " auctions") : "Insufficient sales";
      }) + row("Bid vs. launch", m => {
        const info = facts(m);
        return info.recent.price && info.yen ? R.signed(info.recent.price / info.yen - 1) : "—";
      });
    const sources = row("Instructions", m => {
      if (m.pdf) return external(R.asset("../", m.pdf), "Manual PDF");
      if (m.manualPhotos) return link(catalog(m) + "#manual", "Manual photos");
      if (facts(m).video) return link(catalog(m) + "#manual-excerpts", "Video excerpts");
      return m.guide ? link(catalog(m) + "#manual", "Related guide") : "Unavailable";
    }) + row("Product page", m => external(m.product, R.itemNumber(m) ? "Tamashii #" + R.itemNumber(m) : m.productLabel || "Archive")) +
      row("MyFigureCollection", m => m.mfc ? external("https://myfigurecollection.net/item/" + m.mfc, "#" + m.mfc) : "Unconfirmed");
    // Do not infer absence when one design has no listing for the other's weapon.
    const gear = new Map(items.map(m => [m, new Map(R.weaponRows(m).map(([name, status, , extra]) =>
      [name, extra ? link(R.manualUrl(extra, { root: "../" }), "Separate · " + extra) : esc(status)]))]));
    const names = new Set(items.flatMap(m => [...gear.get(m).keys()]));
    const weapons = [...names].map(name => row(name, m => gear.get(m).get(name) || "Not listed")).join("");
    return '<div class="pair-photos">' + items.map(figure).join("") + '</div>' +
      group("Release details", releases) +
      (prices ? group("Prices in Japan", prices) + '<p class="pair-note">Shop asks as of ' + esc(R.dayLabel(root.PRICE_CHECK.checked)) +
        '. Winning bids use at least three new or unopened Yahoo! Japan auctions from ' + esc(data.period) + '. ' +
        link("../insights/#sales", "Check sale records") + '</p>' : "") +
      (weapons ? group("Weapons and equipment", weapons) + '<p class="pair-note">“Not listed” means the reference for this design does not cover that item. Open each release for the parts list and sources.</p>' : "") +
      group("Manuals and sources", sources);
  }

  root.MechCompare = { pair, markup };
  if (typeof document === "undefined") return;
  const view = document.getElementById("pair-view");
  if (!view) return;
  const data = JSON.parse(view.dataset.facts);
  const inputs = [...document.querySelectorAll("[data-edition]")];
  const filter = document.getElementById("different");
  const share = document.getElementById("share-pair");
  const notice = document.getElementById("pair-status");
  let items;
  function update(push) {
    inputs.forEach((input, i) => {
      input.value = slug(items[i]);
      for (const option of input.options) option.disabled = option.value === slug(items[1 - i]);
    });
    view.innerHTML = markup(items, data, filter.checked);
    document.title = items.map(m => m.name).join(" vs. ") + " | Mechenable";
    const search = new URLSearchParams({ a: slug(items[0]), b: slug(items[1]) });
    if (filter.checked) search.set("diff", "1");
    if (push) history.pushState(null, "", "?" + search);
    notice.textContent = "";
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    items = pair(params.get("a"), params.get("b"));
    filter.checked = params.get("diff") === "1";
    update(false);
  }
  inputs.forEach((input, i) => input.onchange = () => {
    items[i] = bySlug.get(input.value);
    update(true);
  });
  filter.onchange = () => update(true);
  document.getElementById("swap-pair").onclick = () => { items.reverse(); update(true); };
  share.onclick = async () => {
    const url = new URL(location.href);
    url.searchParams.set("a", slug(items[0]));
    url.searchParams.set("b", slug(items[1]));
    try {
      await navigator.clipboard.writeText(url.href);
      notice.textContent = "Link copied";
    } catch {
      notice.textContent = url.href;
    }
  };
  window.addEventListener("popstate", restore);
  restore();
})(typeof window === "undefined" ? globalThis : window);
