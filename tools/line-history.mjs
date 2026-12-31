// One editorial highlight per year. Editions, amounts and dates come from the
// same launch records as the price charts. Use an extra source for interviews.
const guide = "https://tamashiiweb.com/store/tokyo/img/event/202407/J_E_TNS_MBfes_2024.pdf";
const highlights = {
  2011: ["00 Gundam Seven Sword", "Seven Sword starts the line",
    "Mechanical designer Kanetake Ebikawa supervised the first figure from start to finish. In July, collectors could add the 0 Raiser and GN Sword III to Seven Sword. The Trans-Am Raiser followed at Tamashii Nation in November.",
    guide + "#page=5", "Festival guide, p. 5"],
  2012: ["Freedom Gundam", "Gundam SEED joins the lineup",
    "Freedom brought Kira Yamato’s blue wings to Metal Build in March. At Tamashii Nation in October, Bandai applied a light-catching prism coating to the white armor for an event edition.",
    "https://tamashii-nation.tamashiiweb.com/2012/item_fg.html", "Prism Coat edition"],
  2013: ["Destiny Gundam", "Destiny spreads its wings",
    "Exia and 00 Raiser filled out the Gundam 00 lineup. December’s Destiny gave Gundam SEED Destiny its own place on the shelf, with a long anti-ship sword and a folding cannon mounted on opposite sides of the backpack."],
  2014: ["Laevatein", "Beyond Gundam",
    "Full Metal Panic! brought a different kind of machine to the line. The ARX-8 Laevatein traded Gundam’s familiar beam weapons for a demolition gun and a pair of monomolecular cutters."],
  2015: ["Strike Freedom Gundam", "The frame becomes part of the design",
    "Strike Freedom’s exposed gold joints made the metal visible. Animator Satoshi Shigeta describes how the team sized the wings to keep a strong silhouette even after removing the DRAGOON units.",
    "https://tamashiiweb.com/topics/detail/t_kokkaku_87.html", "Shigeta interview"],
  2016: ["Gundam Astray Red Frame", "Build out the Astray",
    "Red Frame and the Flight Unit Option Set arrived on the same day in March. Collectors could add the backpack separately. December’s Blue Frame came with its full weapons loadout in the box.",
    "https://tamashiiweb.com/item/11179/", "Flight Unit"],
  2017: ["Gundam F91", "Into the Universal Century",
    "F91 brought the Universal Century to Metal Build. Designer Kunio Okawara gave its variable-speed beam rifles extending barrels and linked fins, so you can see the weapons change settings.",
    "https://tamashiiweb.com/item/13436/", "F91 design notes"],
  2018: ["Mazinger Z", "A super robot takes flight",
    "Mazinger Z brought the segmented armor of the INFINITY film to Metal Build. Its Jet Scrander and detachable fists let collectors stage a Rocket Punch."],
  2019: ["Evangelion Unit-01", "Steel muscles for Unit-01",
    "Evangelion mechanical designer Ikuto Yamashita redrew Unit-01 for Metal Build. The exposed metal follows the contours of a much leaner, more organic body."],
  2020: ["Freedom Gundam Concept 2", "Freedom gets a second design",
    "Eight years after the first Freedom, Concept 2 changed how the wings spread and the shoulder cannons swing forward. The new hinges let the figure hold its full-burst pose with straight barrels."],
  2021: ["Ryujinmaru (Dragon Scale)", "Dragon Scale debuts",
    "For Metal Build’s tenth anniversary, Ryujinmaru from Mashin Hero Wataru launched its first spin-off. Moving armor plates overlap like scales as the body twists."],
  2022: ["Hi-ν Gundam", "A novel design opens up",
    "Hi-ν came from the novel Beltorchika’s Children. Opening panels on the shoulders, chest and waist reveal a second layer of mechanical detail beneath the armor."],
  2023: ["GN Arms Type-E", "A support craft for Exia",
    "GN Arms Type-E gave Exia a docking platform with its own cannons, claws and oversized GN swords. The support craft sold separately from the mobile suit.",
    "https://tamashiiweb.com/item/14240/", "Original release"],
  2024: ["Strike Freedom Gundam (Metal Build Festival 2024)", "Metal Build Festival",
    "The Tokyo festival looked back to Seven Sword and the designers behind the line. Two SEED Destiny rivals returned in festival editions, Strike Freedom in June and Destiny Full Package in July.",
    guide + "#page=2", "Festival guide"],
  2025: ["Zeta Gundam", "From mobile suit to Wave Rider",
    "Zeta folds into its Wave Rider flight form. The team worked with the films’ mechanical animation director on the silhouette, down to the way the rifle attaches to the flying armor."],
  2026: ["Hatsune Miku", "From cockpit to concert stage",
    "Fifteen years after Seven Sword, Metal Build brought its alloy joints to virtual singer Hatsune Miku. Her flexible twin-tails follow the pose, and her heels open out for extra balance."]
};

export function lineHistory({ records, checked, R, seriesNames }) {
  const esc = R.escapeHtml;
  const sorted = [...records.values()].sort((a, b) =>
    a.launch.date.localeCompare(b.launch.date) || a.m.name.localeCompare(b.m.name, "en"));
  const years = new Map(), upcoming = [];
  // The observation year and release year are independent. Mercari
  // orders have no verified sale dates, so leave them out of this index.
  const sales = new Map(), offers = new Map();
  for (const row of sorted) {
    for (const date of [...row.sales.map(s => s[0]), ...row.ebay.map(s => s.date)]) {
      const year = date.slice(0, 4);
      sales.set(year, (sales.get(year) || 0) + 1);
    }
    for (const [date, yen, shop] of row.archived) {
      const year = date.slice(0, 4);
      if (!offers.has(year)) offers.set(year, []);
      offers.get(year).push({date, yen, shop, m: row.m});
    }
    if (R.isFuture(row.launch.date, checked)) {
      upcoming.push(row);
      continue;
    }
    const year = row.launch.date.slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(row);
  }
  const max = Math.max(...Array.from(years.values(), rows => rows.length));
  const url = m => esc(R.manualUrl(m.name, { root: "../" }));
  const external = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
  const yearLinks = Array.from(years, ([year, rows]) => {
    const size = Math.round(100 * rows.length / max);
    return `<a href="#year-${year}" aria-label="${year}, ${R.plural(rows.length, "release")}">
        <strong>${rows.length}</strong><svg aria-hidden="true" viewBox="0 0 40 100" preserveAspectRatio="none"><rect y="${100 - size}" width="40" height="${size}" rx="2"/></svg><span>${year}</span>
      </a>`;
  });
  function editionList(rows, planned = false) {
    return `<ul class="edition-list">${rows.map(({m, launch}) => {
      const date = R.releaseLabel(launch.date);
      const price = launch.yen ? R.formatMoney(launch.yen, "JPY") : "TBA";
      const href = url(m);
      return `<li><time datetime="${launch.date}">${date}</time>
        <a href="${href}">${esc(m.name)}<small>${esc(seriesNames[m.series] || m.series)} · ${R.isOptionSet(m) ? "Option set" : "Figure"}</small></a>
        ${planned ? `<span>${price}</span>` : `<a href="${href}#history" aria-label="${esc(m.name)}, launch price ${price}. View price history">${price} →</a>`}</li>`;
    }).join("\n")}</ul>`;
  }
  function marketLinks(year) {
    const count = sales.get(year);
    const quotes = offers.get(year) || [];
    const bidLink = count ? `<a class="needs-js line-sales" href="../insights/?period=${year}#sales">Dated bids and sales in ${year} (${count}) →</a>` : "";
    if (!quotes.length) return bidLink;
    quotes.sort((a, b) => a.date.localeCompare(b.date) || a.m.name.localeCompare(b.m.name, "en"));
    return `${bidLink}
      <details class="line-market"${quotes.length <= 2 ? " open" : ""}>
        <summary>Archived shop buybacks in ${year} (${quotes.length})</summary>
        <p>These are offers from shops to collectors.${!count ? " No completed sales or winning bids were verified for " + year + "." : ""}</p>
        <div class="line-quotes">${quotes.map(({date, m, yen, shop}) =>
          `<div><a href="${url(m)}?year=${year}#history">${esc(m.name)} · ${R.formatMoney(yen, "JPY")}</a>
            <span>${R.dayLabel(date)} · ${external(shop.url, shop.shop)}</span></div>`).join("\n")}</div>
      </details>`;
  }
  const timeline = Array.from(years, ([year, rows]) => {
    const [name, headline, story, source, label] = highlights[year] || [rows[0].m.name, rows[0].m.name];
    const featured = rows.find(r => r.m.name === name);
    if (!featured) throw Error(`Check ${year} history milestone: ${name} did not launch that year`);
    const { m } = featured;
    const sets = rows.filter(r => R.isOptionSet(r.m)).length;
    const counts = [rows.length - sets && R.plural(rows.length - sets, "figure"), sets && R.plural(sets, "option set")].filter(Boolean);
    return `<section class="line-year" id="year-${year}">
      <h2><a href="#years" aria-label="${year}, back to year index">${year}</a></h2>
      <a class="line-image" href="${url(m)}"><img src="../${esc(R.thumbUrl(m.image))}" loading="lazy" decoding="async" alt="${esc(name)}"></a>
      <div class="line-story">
        <h3>${esc(headline)}</h3>
        ${story ? `<p>${esc(story)}</p>` : ""}
        <div class="line-links"><a href="${url(m)}">${esc(name)} →</a>${external(source || m.product, label || "Tamashii Web")}</div>
      </div>
      <details class="line-releases">
        <summary>${year} releases <span>${counts.join(" · ")}</span></summary>
        ${editionList(rows)}${marketLinks(year)}
      </details>
    </section>`;
  });
  const body = `    <article class="tab-panel is-active" data-panel="history">
      <div class="hero hero-slim">
        <div class="container hero-inner">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> / <a href="../metal-build/">Metal Build</a> / History</nav>
          <h1 class="slash-title">Metal Build history</h1>
          <p class="line-intro">In 2011, Bandai asked mecha designers to rethink familiar machines as finished figures with die-cast metal joints. The first was 00 Gundam Seven Sword. It cost ¥14,490 in Japan.</p>
          <div class="line-links">${external(guide + "#page=2", "Tamashii’s design story")}${external("https://myfigurecollection.net/entry/26002", "MyFigureCollection")}<a href="../insights/#history">Compare prices →</a></div>
        </div>
      </div>
      <div class="section container line-history">
        <nav id="years" aria-label="Releases by year">
          <div class="section-head"><div><h2>Releases by year</h2><p>${sorted.length - upcoming.length} figures and option sets through ${R.dayLabel(checked)}. Each edition counts once, at its first Japanese release.</p></div>
            ${upcoming.length ? `<a href="#announced">${upcoming.length} upcoming ↓</a>` : ""}
          </div>
          <div class="year-bars">${yearLinks.join("\n")}</div>
        </nav>
        <p class="line-hint">Choose a year to see the lineup. Select a launch price to open its history.</p>
        ${timeline.join("\n")}
        ${upcoming.length ? `<section id="announced" class="line-future"><div class="section-head"><h2>Upcoming releases</h2><a href="#years">Back to years ↑</a></div>
          <p>Scheduled dates and Japanese list prices as of ${R.dayLabel(checked)}.</p>${editionList(upcoming, true)}</section>` : ""}
      </div>
    </article>`;
  return { body, items: sorted.map(r => r.m) };
}
