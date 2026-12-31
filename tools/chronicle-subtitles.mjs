import { readFileSync } from "node:fs";

// The timing references are the two Chinese-captioned uploads embedded by
// AE Media. Copies on other sites may have different intros and end cards.
const players = {
  "gn-arms": { video: "l3365qjzkgi", source: "https://www.aemedia.org/2022/11/gundam-00-revealed-chronicle-ep2-gn-arms.html" },
  "astraea-ii": { video: "y3516x91qgq", source: "https://www.aemedia.org/2023/06/gundam-00-revealed-chronicle-ep3-astraea2.html" }
};
const tracks = { en: "English", ja: "日本語", "ja-ruby": "日本語 + ふりがな" };
const reading = /\[([\p{Script=Han}々]+):([ぁ-ゖ]+)\]/gu;
const clock = seconds => new Date(seconds * 1000).toISOString().slice(11, 23);
const escapeText = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function parseCues(rows, duration) {
  let last = 0;
  if (!Array.isArray(rows) || !rows.length) throw new Error("Missing subtitle cues");
  return rows.map((row, index) => {
    const bad = () => { throw new Error("Invalid subtitle cue " + (index + 1)); };
    if (!Array.isArray(row) || row.length !== 4) bad();
    const [start, end, en, jp] = row;
    if (![start, end].every(Number.isFinite) || start < last || start >= end || end > duration) bad();
    if (![en, jp].every(s => typeof s === "string" && s.trim() && !/[\r\n]/.test(s))) bad();
    last = end;
    const ja = escapeText(jp).replace(reading, "$1");
    if (/[[\]]/.test(ja)) bad();
    return { start, end, en: escapeText(en), ja,
      "ja-ruby": escapeText(jp).replace(reading, "<ruby>$1<rt>$2</rt></ruby>") };
  });
}

export function subtitlesFor({ id, duration, name }) {
  if (!Object.hasOwn(players, id)) return null;
  const { video, source } = players[id];
  const file = new URL(`../sources/revealed-chronicle/${id}.json`, import.meta.url);
  const seconds = duration.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);
  const cues = parseCues(JSON.parse(readFileSync(file, "utf8")), seconds);
  const files = new Map();
  const downloads = Object.entries(tracks).map(([key, label]) => {
    const path = `subtitles/${id}.${key}.vtt`;
    const body = cues.map(c => `${clock(c.start)} --> ${clock(c.end)}\n${c[key]}`).join("\n\n");
    files.set("revealed-chronicle/" + path, `WEBVTT\n\n${body}\n`);
    return `<a href="${path}" download lang="${key.slice(0, 2)}">${label}</a>`;
  }).join(" ");
  const videoUrl = "https://v.qq.com/txp/iframe/player.html?vid=" + video;
  const html = `
        <section class="chronicle-player subtitle-reader" id="${id}-subtitles" aria-labelledby="${id}-heading" tabindex="-1">
          <div class="reader-heading">
            <h2 id="${id}-heading">${name} subtitles</h2>
            <a href="#${id}" aria-label="Close subtitles and return to ${name}">Close ×</a>
          </div>
          <div class="reader-options needs-js">
            <label>Show <select class="select select-sm" data-language>
              <option value="both">English + 日本語</option>
              <option value="ja">日本語</option>
              <option value="en">English</option>
            </select></label>
            <label><input type="checkbox" data-readings checked> Furigana <span lang="ja">ふりがな</span></label>
          </div>
          <div class="reader-grid">
            <div class="reader-screen needs-js">
              <div class="reader-video">
                <button type="button" data-embed="${videoUrl}" class="btn">Load ${name} on Tencent Video</button>
              </div>
              <div class="reader-cue" aria-hidden="true"></div>
              <div class="reader-sync" hidden>
                <span role="status"></span>
                <button type="button" data-fullscreen hidden>Full screen with subtitles</button>
                <button type="button" data-unload>Captions only</button>
              </div>
              <div class="reader-controls">
                <button type="button" data-play>Start captions</button>
                <button type="button" data-shift="-1" aria-label="Move captions back one second">−1s</button>
                <button type="button" data-shift="1" aria-label="Move captions forward one second">+1s</button>
                <output>0:00</output>
                <input type="range" min="0" max="${Math.ceil(cues.at(-1).end)}" step="0.25" value="0" aria-label="Caption time">
              </div>
              <p class="reader-hint">Load the video to sync automatically, or use the controls above to read at your own pace.</p>
            </div>
            <ol class="reader-lines" aria-label="${name} dialogue">${cues.map(c => `
              <li data-start="${c.start}" data-end="${c.end}"><time>${clock(c.start).slice(3,8)}</time><div><span lang="ja">${c["ja-ruby"]}</span><span lang="en">${c.en}</span></div></li>`).join("")}
            </ol>
          </div>
          <div class="reader-downloads"><strong>Download WebVTT</strong> ${downloads}</div>
          <p>Fan translations of <a href="${source}" target="_blank" rel="noopener noreferrer">AE Media’s Chinese captions</a>. Japanese wording may differ from the audio. Timed to the story on <a href="${videoUrl}" target="_blank" rel="noopener noreferrer">Tencent Video</a>, excluding the product promo.</p>
        </section>`;
  return { html, files, videoUrl };
}
