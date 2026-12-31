import { subtitlesFor } from "./chronicle-subtitles.mjs";

const trailer = "fOfp4z8EG0Q";
const devise = "nVLtUO5vR0w";
const youtube = id => "https://www.youtube.com/watch?v=" + id;

// Story chapters are separate from product videos. Times are for the linked
// uploads, which may include a Metal Build film after the story.
const chapters = [
  {
    id: "devise", name: "Devise", date: "April 2022", duration: "8:28",
    summary: "After Setsuna’s mission in Azadistan, Celestial Being tests the Double Drive system on Exia and Dynames.",
    sources: [["YouTube", youtube(devise)], ["Nico Nico", "https://www.nicovideo.jp/watch/sm40274185"]],
    captions: "YouTube · English and Chinese CC",
    original: "LLtzyOBQCJc",
    releases: ["gundam-devise-exia", "gundam-dynames-devise-dynames"]
  },
  {
    id: "gn-arms", name: "GN Arms", date: "November 2022", duration: "9:23",
    summary: "With the UN’s new GN-X units closing in, Lasse brings the GN Arms to the Ptolemaios and considers deploying the Astraea II.",
    sources: [["Nico Nico", "https://www.nicovideo.jp/watch/sm41390109"], ["Bilibili", "https://www.bilibili.com/video/BV1Ch4y1s7QN/"]],
    captions: "Tencent Video · English + 日本語 · Furigana",
    original: "cU3SV0D7DpU",
    releases: ["gn-arms-type-e"]
  },
  {
    id: "astraea-ii", name: "Astraea II", date: "May 2023", duration: "9:53",
    summary: "As Celestial Being rebuilds at Lagrange 3, Ian sends Tieria to test the Proto XN Unit aboard the Astraea II.",
    sources: [["AE Media", "https://www.aemedia.org/2023/06/gundam-00-revealed-chronicle-ep3-astraea2.html"]],
    captions: "Tencent Video · English + 日本語 · Furigana",
    original: "_BwMhfx6sm8",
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
  const youtubePanel = (id, name, video, back, note) => `
        <section class="chronicle-player youtube-player" id="${id}" aria-labelledby="${id}-heading" tabindex="-1">
          <div class="reader-heading">
            <h2 id="${id}-heading">${name}</h2>
            <a href="#${back}" aria-label="Close ${name}">Close ×</a>
          </div>
          <div class="reader-video needs-js">
            <button type="button" data-embed="https://www.youtube-nocookie.com/embed/${video}?playsinline=1&amp;cc_lang_pref=en&amp;cc_load_policy=1" class="btn">Load ${name} on YouTube</button>
          </div>
          <p>${note} <a href="${youtube(video)}" ${external}>Open on YouTube ${R.ICON_OPEN}</a></p>
        </section>`;
  const cards = chapters.map(({id, name, date, summary, duration, captions, releases, sources}, i) => {
    const reader = readers.get(id);
    const links = reader ? [["Tencent", reader.videoUrl], ...sources] : sources;
    return `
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
              <a class="btn btn-primary needs-js" data-watch href="#${id}-${reader ? "subtitles" : "video"}" aria-label="Watch ${esc(name)} on this page">
                <svg width="13" height="14" viewBox="0 0 13 14" aria-hidden="true"><path d="M1 1v12l11-6z" fill="currentColor"/></svg>${reader ? "Watch with subtitles" : "Watch here"}
              </a>${reader ? `
              <a class="read-subs" href="#${id}-subtitles" aria-label="Read ${name} in English and Japanese">Transcript ↓</a>` : ""}
            </div>
            <div class="chapter-sources">${links.map(([label, url]) =>
              `<a href="${esc(url)}" ${external} aria-label="${esc(name)} on ${label}">${label} ${R.ICON_OPEN}</a>`).join("")}</div>
          </div>
        </li>`;
  }).join("");
  const body = `    <section class="tab-panel is-active" data-panel="revealed-chronicle">
      <div class="hero chronicle-hero" id="chronicle">
        <div class="container hero-inner">
          <div>
            <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> / <a href="../metal-build/?series=00">Metal Build</a></nav>
            <h1><span>Mobile Suit Gundam 00</span>Revealed Chronicle</h1>
            <p>Three short stories follow Celestial Being’s Double Drive experiments during and after the first season of <i>Gundam 00</i>.</p>
            <div class="line-links">
              <a href="#trailer" data-watch>Official trailer · YouTube</a>
              <a href="https://tamashiiweb.com/item_character/gundam_oo_rc/?wovn=en" ${external}>Story and cast ${R.ICON_OPEN}</a>
            </div>
          </div>
          <img src="../${logo}" alt="" width="996" height="274">
        </div>
      </div>
      <div class="container chronicle-guide">
        <ol class="chapters" aria-label="Chapters in release order">${cards}
        </ol>
        <details class="chapter-note">
          <summary>Original YouTube uploads · Private</summary>
          ${chapters.map(c => `<a href="${youtube(c.original)}" ${external}>${esc(c.name)} ${R.ICON_OPEN}</a>`).join(" ")}
        </details>
${youtubePanel("trailer", "Official trailer", trailer, "chronicle", "Gundam Channel International · 1:17")}
${youtubePanel("devise-video", "Devise", devise, "devise", "KY\\\\JustKY · Select CC for English or Chinese.")}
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
