import { subtitlesFor } from "./chronicle-subtitles.mjs";

// Story chapters are separate from product videos. Times are for the linked
// uploads, which may include a Metal Build film after the story.
const chapters = [
  {
    id: "devise", name: "Devise", date: "April 2022", duration: "8:28",
    summary: "After Setsuna’s mission in Azadistan, Celestial Being tests the Double Drive system on Exia and Dynames.",
    watch: ["YouTube", "https://www.youtube.com/watch?v=nVLtUO5vR0w"],
    captions: "English and Chinese captions · KY\\\\JustKY",
    extra: ["Nico Nico", "https://www.nicovideo.jp/watch/sm40274185"],
    releases: ["gundam-devise-exia", "gundam-dynames-devise-dynames"]
  },
  {
    id: "gn-arms", name: "GN Arms", date: "November 2022", duration: "9:23",
    summary: "With the UN’s new GN-X units closing in, Lasse brings the GN Arms to the Ptolemaios and considers deploying the Astraea II.",
    watch: ["Nico Nico", "https://www.nicovideo.jp/watch/sm41390109"],
    captions: "Japanese audio · Chinese subtitles on Bilibili",
    extra: ["Bilibili", "https://www.bilibili.com/video/BV1Ch4y1s7QN/"],
    releases: ["gn-arms-type-e"]
  },
  {
    id: "astraea-ii", name: "Astraea II", date: "May 2023", duration: "9:53",
    summary: "As Celestial Being rebuilds at Lagrange 3, Ian sends Tieria to test the Proto XN Unit aboard the Astraea II.",
    watch: ["Tencent Video", "https://v.qq.com/txp/iframe/player.html?vid=y3516x91qgq"],
    captions: "Chinese subtitles · Figure promo after 6:30",
    extra: ["AE Media", "https://www.aemedia.org/2023/06/gundam-00-revealed-chronicle-ep3-astraea2.html"],
    releases: ["gundam-astraea-ii", "proto-xn-unit"]
  }
];

// Tamashii also lists these releases under the project. They don't have
// dedicated chapters, so link back to the guide without implying a cameo.
const otherReleases = ["gundam-dynames-saga", "1-5-gundam"];
const logo = "assets/images/origins/gundam-00-rc.webp";

export function chronicleLink(slug) {
  const chapter = chapters.find(c => c.releases.includes(slug));
  if (!chapter && !otherReleases.includes(slug)) return "";
  const destination = chapter ? "#" + chapter.id : "";
  const label = chapter ? "Watch chapter " + (chapters.indexOf(chapter) + 1) + " · " + chapter.name : "Explore all three chapters";
  return `<a class="chronicle-link" href="../../revealed-chronicle/${destination}">
            <img src="../../${logo}" width="996" height="274" alt="">
            <span>Gundam 00 Revealed Chronicle<small>${label}</small></span>
            <span aria-hidden="true">→</span>
          </a>`;
}

export function revealedChronicle(manuals, R) {
  const esc = R.escapeHtml;
  const bySlug = new Map(manuals.map(m => [R.slug(m.name), m]));
  const lineup = [...chapters.flatMap(c => c.releases), ...otherReleases];
  for (const slug of lineup) {
    if (bySlug.get(slug)?.series !== "00") throw new Error("Unknown Gundam 00 release in Revealed Chronicle: " + slug);
  }
  const thumb = slug => "../" + esc(R.thumbUrl(bySlug.get(slug).image));
  const readers = new Map(chapters.map(c => [c.id, subtitlesFor(c)]).filter(([, reader]) => reader));
  const external = 'target="_blank" rel="noopener noreferrer"';
  const cards = chapters.map(({id, name, date, summary, duration, captions, releases, watch, extra}, i) => `
        <li id="${id}" class="chapter">
          <div class="chapter-cover">
            <img src="${thumb(releases[0])}" alt="" decoding="async">
            <span>Chapter 0${i + 1}</span><time datetime="PT${duration.replace(":", "M")}S">${duration}</time>
          </div>
          <div class="chapter-body">
            <div class="chapter-heading"><h2>${esc(name)}</h2><span>${date}</span></div>
            <p>${esc(summary)}</p>
            <small>${esc(captions)}</small>
            <div class="chapter-actions">
              <a class="btn btn-primary" href="${esc(watch[1])}" ${external} aria-label="Watch ${esc(name)} on ${watch[0]}">
                <svg width="13" height="14" viewBox="0 0 13 14" aria-hidden="true"><path d="M1 1v12l11-6z" fill="currentColor"/></svg>Watch on ${watch[0]}
              </a>
              <a href="${esc(extra[1])}" ${external} aria-label="${esc(name)} on ${extra[0]}">${extra[0]} ${R.ICON_OPEN}</a>
            </div>
            ${readers.has(id)
              ? `<a class="read-subs" href="#${id}-subtitles" aria-label="Open English and Japanese subtitles for ${name}">Subtitles · English / <span lang="ja">日本語</span> ↓</a>`
              : '<span class="read-subs">English available on YouTube CC</span>'}
          </div>
        </li>`).join("");
  const body = `    <section class="tab-panel is-active" data-panel="revealed-chronicle">
      <div class="hero chronicle-hero">
        <div class="container hero-inner">
          <div>
            <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> / <a href="../metal-build/?series=00">Metal Build</a></nav>
            <h1><span>Mobile Suit Gundam 00</span>Revealed Chronicle</h1>
            <p>Three short stories follow Celestial Being’s Double Drive experiments during and after the first season of <i>Gundam 00</i>.</p>
            <div class="line-links">
              <a href="https://www.youtube.com/watch?v=fOfp4z8EG0Q" ${external}>Official trailer ${R.ICON_OPEN}</a>
              <a href="https://tamashiiweb.com/item_character/gundam_oo_rc/?wovn=en" ${external}>Story and cast ${R.ICON_OPEN}</a>
            </div>
          </div>
          <img src="../${logo}" alt="" width="996" height="274">
        </div>
      </div>
      <div class="container chronicle-guide">
        <ol class="chapters" aria-label="Chapters in release order">${cards}
        </ol>
        <p class="chapter-note">All three chapters have Japanese audio. Chapters 2 and 3 include a bilingual reader with optional furigana.</p>
${Array.from(readers.values(), r => r.html).join("")}
        <script defer src="../js/chronicle-subtitles.js"></script>
        <div class="section-head">
          <h2>Related Metal Build releases</h2>
          <a class="text-btn" href="../metal-build/?series=00">All Gundam 00 releases →</a>
        </div>
        <div class="chronicle-lineup">${lineup.map(slug => `
          <a href="../metal-build/${slug}/"><img src="${thumb(slug)}" loading="lazy" alt="">${esc(bySlug.get(slug).name)}</a>`).join("")}
        </div>
      </div>
    </section>`;
  return { body, items: chapters.map(({ name, id }) => ({ name, id })), files: Array.from(readers.values()).flatMap(r => [...r.files]) };
}
