import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { indexSources } from "./manual-sources.mjs";
import { indexProductVideos, indexAnnouncements, releaseMedia } from "./product-videos.mjs";
import { parseCues, subtitlesFor } from "./chronicle-subtitles.mjs";
import "../js/render.js";

const R = globalThis.MechRender;
globalThis.window = globalThis;
await import("../js/manuals-data.js");
const manuals = window.MANUALS;
const releases = new Map(manuals.map(m => [R.slug(m.name), m]));
const index = indexSources(releases);
const context = { manuals, today: "2099-01-01", seriesNames: window.MANUAL_SERIES_NAMES || {} };
let count = 0;
for (const [slug, references] of index) {
  const figure = releases.get(slug);
  const html = R.releaseInfoHtml(figure, { ...context, references });
  for (const link of references) {
    assert.ok(html.includes('href="' + R.escapeHtml(link.url) + '"'), slug);
    if (link.photo) assert.ok(html.includes('href="' + R.escapeHtml(link.photo) + '"'), slug);
    assert.ok(html.includes(R.escapeHtml(link.credit)) && html.includes(R.escapeHtml(link.label)), slug);
    count++;
  }
}

// Exercise each accepted format independently of what is currently in the catalog.
const release = "strike-gundam";
const clip = { release, credit: "A & B", label: "<diagram>", url: "https://www.youtube.com/watch?v=T3b4oIXQbP4", at: "12:50" };
const part = { ...clip, url: "https://www.bilibili.com/video/BV1kXdcYQEnS/?p=2", at: "0:40" };
const article = { release, credit: "Collector", label: "Page one", url: "https://example.org/instructions" };
const references = indexSources(releases, [clip, part, article]).get(release);
assert.deepEqual(references.map(link => link.url), [clip.url + "&t=770s", part.url + "&t=40", article.url]);
for (const invalid of [
  { release: "unknown-edition" }, { credit: " " }, { label: "" }, { time: "1:05" },
  { at: "1:61" }, { at: undefined }, { url: clip.url + "&t=5" }, { url: "https://example.org/article" },
  { url: "javascript:alert(0)", at: undefined }, { url: "http://example.org", at: undefined },
  { url: "https://www.bilibili.com/video/invalid", at: undefined }
]) {
  assert.throws(() => indexSources(releases, [{ ...clip, ...invalid }]), /entry 1/);
}
assert.throws(() => indexSources(releases, [clip, clip]), /duplicate/);

const figure = { ...releases.get(release), pdf: null, manualPhotos: null };
const photo = { ...article, photo: "https://example.org/stand.jpg" };
const detail = { ...photo, photo: "https://example.org/close-up.jpg", label: "Lock detail" };
const photos = indexSources(releases, [photo, detail]).get(release);
const partial = R.releaseInfoHtml(figure, { ...context, references: photos });
assert.ok(partial.includes("Manual photos (partial)"));
assert.ok(partial.includes(photo.photo) && partial.includes(detail.photo));
assert.equal(partial.split(article.url).length - 1, 1, "credit a shared listing once");
assert.throws(() => indexSources(releases, [photo, photo]), /duplicate/);
assert.throws(() => indexSources(releases, [{ ...clip, photo: detail.photo }]), /separate entries/);
for (const invalid of ["javascript:alert(0)", "http://example.org/image", "https://user@example.org", null, article.url]) {
  assert.throws(() => indexSources(releases, [{ ...article, photo: invalid }]), /entry 1/);
}
const html = R.releaseInfoHtml(figure, { ...context, references });
assert.match(html, /&lt;diagram&gt;/);
assert.match(html, /A &amp; B/);
assert.match(html, /issues\/new\?title=/);
assert.match(html, /edit\/main\/sources\/manuals\.json/);
assert.equal(R.manualStatus(figure, context.today), "missing");
const cards = { videoReleases: new Set([release]) };
assert.match(R.manualCardHtml(figure, cards), /#manual-excerpts/);
const complete = { ...figure, pdf: "https://example.org/manual.pdf" };
assert.match(R.manualCardHtml(complete, cards), /Manual PDF/);
assert.match(R.manualCardHtml(complete, { ...cards, preferVideo: true }), /#manual-excerpts/);
console.log("Checked " + count + " collector links for " + index.size + " releases.");

const product = { release, youtube: "OavFswcyMqU", kind: "trailer", channel: "Gundam Channel Intl", duration: "1:28" };
const timed = { ...product, youtube: "2d5GwnIpIF4", kind: "announcement", duration: "94:55", at: "62:00" };
const videos = indexProductVideos(releases, [product, timed]).get(release);
assert.equal(videos[0].url, "https://www.youtube.com/watch?v=OavFswcyMqU");
assert.equal(videos[1].url, "https://www.youtube.com/watch?v=2d5GwnIpIF4&t=3720s");
const productCard = R.manualCardHtml(complete, { ...cards, productVideo: { url: videos[0].url, label: videos[0].cardLabel } });
assert.ok(productCard.includes(videos[0].url));
assert.match(productCard, /<span>Trailer<\/span>/);
assert.doesNotMatch(productCard, /#manual-excerpts|Manual PDF/);
const bili = { release, bilibili: "BV15s4y1F7ES", kind: "preview", channel: "松明之火", duration: "2:30" };
const segment = { ...bili, bilibili: "BV1Ns4y1B7tK", at: "1:05" };
const mixed = indexProductVideos(releases, [bili, segment, product]).get(release);
assert.equal(mixed[0].url, "https://www.bilibili.com/video/BV15s4y1F7ES/");
assert.equal(mixed[1].url, "https://www.bilibili.com/video/BV1Ns4y1B7tK/?t=65");
const biliCard = R.manualCardHtml(complete, { ...cards, productVideo: { url: mixed[0].url, label: "Preview", platform: "Bilibili" } });
assert.match(biliCard, /on Bilibili"/);
assert.doesNotMatch(biliCard, /YouTube/);
for (const [kind, label, cardLabel] of [
  ["event", "Watch event footage", "Event"],
  ["unboxing", "Watch unboxing", "Unboxing"],
  ["hands-on", "Watch hands-on video", "Hands-on"],
  ["photo-preview", "Watch photo preview", "Preview"]
]) {
  const [source] = indexProductVideos(releases, [{ ...timed, kind }]).get(release);
  assert.equal(source.label, label);
  assert.equal(source.cardLabel, cardLabel);
  assert.equal(source.url, videos[1].url);
}
for (const invalid of [
  { release: "unknown-edition" }, { youtube: "x&list=1234" }, { kind: "review" }, { channel: " " },
  { at: "1:29" }, { at: "1:28" }, { duration: "0:00" }, { duration: "0:60" }, { url: clip.url },
  { bilibili: bili.bilibili }, { youtube: null }
]) {
  assert.throws(() => indexProductVideos(releases, [{ ...product, ...invalid }]), /entry 1/);
}
assert.throws(() => indexProductVideos(releases, [product, product]), /duplicate/);
assert.throws(() => indexProductVideos(releases, [bili, { ...bili, at: "0:10" }]), /duplicate/);
assert.throws(() => indexProductVideos(releases, [{ ...bili, bilibili: "BV15s4y1F7E/" }]), /BV ID/);
assert.throws(() => indexProductVideos(releases, [{ release }]), /exactly one/);
const entries = JSON.parse(readFileSync(new URL("../sources/videos.json", import.meta.url), "utf8"));
const productIndex = indexProductVideos(releases, entries);
console.log("Checked " + entries.length + " product video links for " + productIndex.size + " releases.");

const notice = { release, url: "https://hobby.dengeki.com/news/411875/" };
const press = { release, url: "https://www.atpress.ne.jp/news/49048", issuer: "Bandai", featured: true };
const articles = indexAnnouncements(releases, [notice, press]).get(release);
assert.equal(articles[0].language, "Japanese");
assert.equal(articles[1].issuer, "Bandai");
assert.deepEqual(releaseMedia(videos, articles), [articles[1], ...videos, articles[0]]);
assert.deepEqual(releaseMedia(videos), videos);
assert.deepEqual(releaseMedia(undefined, articles), [articles[1], articles[0]]);
assert.throws(() => indexAnnouncements(releases, [notice, notice]), /duplicate/);
assert.throws(() => indexAnnouncements(releases, [press, { ...notice, featured: true }]), /multiple featured/);
for (const invalid of [
  { ...notice, issuer: "Bandai" }, { ...notice, featured: "true" }, { ...notice, title: "test" },
  { ...press, issuer: undefined }, { ...press, url: "https://www.atpress.ne.jp/company/123" }
]) assert.throws(() => indexAnnouncements(releases, [invalid]), /entry 1/);
for (const url of ["https://example.org/news/", "http://figsoku.net/story", "https://hobby.dengeki.com/", "javascript:void(0)"]) {
  assert.throws(() => indexAnnouncements(releases, [{ release, url }]), /entry 1/);
}
const notices = indexAnnouncements(releases, JSON.parse(readFileSync(new URL("../sources/announcements.json", import.meta.url), "utf8")));
console.log("Checked " + [...notices.values()].flat().length + " written announcements for " + notices.size + " releases.");

const sample = [0.5, 2, "A & B", "[任務:にんむ]を始める。"];
const [cue] = parseCues([sample], 2);
assert.equal(cue.en, "A &amp; B");
assert.equal(cue.ja, "任務を始める。");
assert.equal(cue["ja-ruby"], "<ruby>任務<rt>にんむ</rt></ruby>を始める。");
for (const invalid of [[], [sample, sample], [[-1, 1, "A", "あ"]], [[1, 1, "A", "あ"]],
  [[1, 3, "A", "あ"]], [[0, 1, "", "あ"]], [[0, 1, "A", "[任務:ニンム]"]], [[0, 1, "A", "[任務:にんむ"]]]) {
  assert.throws(() => parseCues(invalid, 2), /subtitle cue/);
}
for (const id of ["gn-arms", "astraea-ii"]) {
  const { files } = subtitlesFor({ id, duration: "10:00", name: id });
  assert.equal(files.size, 3);
  const [english, japanese, ruby] = [...files.values()];
  const times = text => text.split("\n").filter(line => line.includes(" --> "));
  assert.ok(times(english).length > 0);
  assert.deepEqual(times(japanese), times(english));
  assert.deepEqual(times(ruby), times(english));
  assert.ok(ruby.includes("<rt>"));
  assert.equal(ruby.replace(/<rt>[^<]+<\/rt>|<\/?ruby>/g, ""), japanese);
  console.log("Checked " + times(english).length + " subtitle cues in three tracks for " + id + ".");
}
