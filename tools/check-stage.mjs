import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captionLink, castRemarksTime, featured, productions, resolve, route } from "../stage/productions.mjs";
import { cueIndex, searchText, activeLines, pairTracks, parse, stamp, toSrt, toVtt, parseReference, unclearPassages, overlappingLines } from "../stage/subtitles.mjs";

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
for (const [n, path] of ["stage-1-full", "stage-2-full", "full-performance", "stage-4"].entries()) {
  assert.ok(home.includes('stage/#' + path + '">Stage ' + (n + 1) + '</a>'));
  const target = resolve("#" + path);
  assert.equal(target.show.id, "stage-" + (n + 1));
  if (n < 3) assert.equal(target.clip, undefined);
}
const indexed = cueIndex({ line: "The Company!", japanese: "<ruby>座組<rt>ざぐみ</rt></ruby>です。" });
for (const query of ["the COMPANY", "座組", "ざぐみ", "ザグミ", "ｻﾞｸﾞﾐです"]) assert.ok(indexed.includes(searchText(query)));
assert.ok(!indexed.includes("ruby"));
const clips = productions.flatMap(show => show.clips || []);
assert.equal(new Set(productions.map(show => show.id)).size, productions.length);
assert.equal(new Set(clips.map(c => c.youtube)).size, clips.length);
assert.deepEqual(productions.filter(show => show.bundled).map(show => show.id), ["stage-1", "stage-2", "stage-3"]);
assert.equal(featured.id, "stage-3");
for (const show of productions) {
  assert.ok(show.title && show.dates && show.japanese);
  assert.equal(resolve("#" + show.id).show, show);
  assert.ok(show.full?.length || show.schedule?.length);
  for (const [, url] of show.full || show.schedule) assert.equal(new URL(url).protocol, "https:");
  if (show.full) assert.deepEqual(resolve(route(show)), { show });
  for (const [index, clip] of (show.clips || []).entries()) {
    assert.equal(clip.part, index + 1);
    assert.deepEqual(resolve(route(show, clip)), { show, clip });
    assert.ok(clip.title && clip.japanese && clip.category);
    assert.ok(Number.isInteger(clip.seconds) && clip.seconds > 0);
    assert.match(clip.youtube, /^[a-zA-Z0-9_-]{11}$/);
    if (clip.bilibili) assert.equal(new URL(clip.bilibili).hostname, "www.bilibili.com");
    assert.ok(["", "ja", "en", "ja,en", "hi", "hy"].includes(clip.captions));
  }
}
for (let part = 1; part <= 31; part++) {
  const { show, clip } = resolve("#clip-" + part);
  assert.equal(show, featured);
  assert.equal(clip.part, part);
  assert.equal(clip.bilibili, "https://www.bilibili.com/video/BV15WAZeWEDs/?p=" + part);
}
assert.equal(resolve("#full-performance").show, featured);
assert.equal(resolve("#full-performance").clip, undefined);
assert.deepEqual(resolve(""), { show: featured });

const exam = resolve("#stage-1-full").show;
const yorknew = resolve("#stage-2-full").show;
assert.equal(captionLink(featured, 1300), null);
assert.equal(captionLink(exam, 1504000).href, "https://www.bilibili.com/video/BV1pu411g7ej/?t=1504");
assert.equal(captionLink(yorknew, yorknew.splitAt - 1).page, 1);
assert.equal(captionLink(yorknew, yorknew.splitAt).href, "https://www.bilibili.com/video/BV1JpBjY2Eey/?p=2&t=0");
assert.deepEqual(captionLink(yorknew, yorknew.splitAt + 1374305), captionLink(yorknew, 1374305, 2));
assert.equal(captionLink(yorknew, 1374305, 1).page, 1);
assert.equal(castRemarksTime(featured), null);
assert.equal(castRemarksTime(yorknew, 1), null);
assert.deepEqual(captionLink(yorknew, castRemarksTime(yorknew)),
  captionLink(yorknew, castRemarksTime(yorknew, 2), 2));

const srt = "1\r\n00:00:01,300 --> 00:00:03,000\r\nテスト\r\nA & B\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,200\r\n次";
const rows = parse(srt);
assert.deepEqual(rows[0], { start: 1300, end: 3000, line: "テスト\nA & B" });
assert.deepEqual(parse(toVtt(rows)), rows);
assert.deepEqual(activeLines(rows, 0), []);
assert.deepEqual(activeLines(rows, 3), [rows[1]]);
assert.deepEqual(activeLines(rows, 1.3), [rows[0]]);
assert.deepEqual(activeLines(rows, 4.2), []);
assert.equal(stamp(7210200), "02:00:10.200");
const vtt = "WEBVTT\n\nNOTE sample\n\n00:01.500 --> 00:02.000 align:center\n<i>Test</i>";
assert.deepEqual(parse(vtt), [{start: 1500, end: 2000, line: "Test"}]);
assert.throws(() => parse(vtt, { readings: true }));
const ruby = "<ruby>道<rt>みち</rt></ruby>";
const annotated = vtt.replace("<i>Test</i>", ruby);
assert.equal(parse(annotated)[0].line, "道");
assert.equal(parse(annotated, { readings: true })[0].line, ruby);
assert.throws(() => pairTracks(rows, rows.slice(1)));
assert.throws(() => pairTracks(rows, [{ ...rows[0], end: 2999 }, rows[1]]));
for (const invalid of ["", "WEBVTT\n", "00:02.100 --> 00:01.200\nBackwards", "01:60.000 --> 02:03.000\nBad time"]) {
  assert.throws(() => parse(invalid));
}
console.log("Checked " + clips.length + " stage clips, SRT and WebVTT import, export and seeking.");

function checkDraft(stem, duration) {
  const read = ext => readFileSync(new URL("../stage/subtitles/hunter-" + stem + "." + ext, import.meta.url), "utf8");
  const english = parse(read("en.vtt"));
  const readings = parse(read("ja-ruby.vtt"), { readings: true });
  const plain = parse(read("ja-ruby.vtt"));
  const paired = pairTracks(english, readings);
  assert.equal(toVtt(english), read("en.vtt"));
  assert.equal(toVtt(readings, { readings: true }), read("ja-ruby.vtt"));
  assert.equal(toVtt(plain), read("ja.vtt"));
  assert.equal(toSrt(plain), read("ja.srt"));
  assert.equal(toSrt(english), read("en.srt"));
  assert.ok(paired.length > 1000 && paired[0].start < 120000 && paired.at(-1).end > duration - 240000);
  const annotated = read("ja-ruby.vtt");
  assert.ok(readings.filter(row => row.line.includes("<rt>")).length > paired.length / 2);
  assert.ok(!annotated.includes("金<rt>きむ"), "Check the reading of money in " + stem);
  if (stem === "stage-1" || stem === "stage-2") {
    assert.ok(annotated.includes("九月<rt>くがつ</rt></ruby><ruby>一日<rt>ついたち"), stem);
    assert.ok(annotated.includes("一日<rt>いちにち"), stem);
    assert.ok(annotated.includes("三点<rt>さんてん"), stem);
  }
  let end = 0;
  for (const [index, cue] of paired.entries()) {
    const at = stem + " " + stamp(cue.start);
    assert.ok(cue.start >= end && cue.end <= duration, at);
    for (const [text, width] of [[cue.line, 42], [plain[index].line, 28]]) {
      const lines = text.split("\n");
      assert.ok(lines.length <= 2 && lines.every(line => line.length <= width), at);
    }
    end = cue.end;
  }
  console.log("Checked " + paired.length + " English and Japanese study cues and all downloads for " + stem + ".");
  return paired;
}

for (const production of productions.filter(item => item.captionCredit)) {
  const { id, seconds, splitAt } = production;
  const combined = checkDraft(id, seconds * 1000);
  const remarks = castRemarksTime(production);
  if (remarks !== null) {
    const opening = combined.find(row => row.start === remarks);
    assert.ok(opening?.line.includes("Thank you") && opening.japanese.includes("ありがとうございます"), id);
  }
  if (!splitAt) continue;
  const joined = [];
  for (const part of [1, 2]) {
    const hash = route(production, undefined, part);
    assert.deepEqual(resolve(hash), { show: production, part });
    const offset = part === 1 ? 0 : splitAt;
    const cues = checkDraft(id + "-part-" + part, part === 1 ? splitAt : seconds * 1000 - splitAt);
    for (const row of cues) joined.push({ ...row, start: row.start + offset, end: row.end + offset });
  }
  assert.deepEqual(joined, combined);
}

const file = readFileSync(new URL("../stage/subtitles/hunter-stage-3.en.vtt", import.meta.url), "utf8");
const show = parse(file);
assert.equal(toVtt(show), file);
assert.deepEqual(parse(toSrt(show)), show);
assert.ok(show[0].start < 5000 && show.at(-1).end >= 11878000);
const markers = unclearPassages(show);
assert.deepEqual(markers.map(row => row.start), [
  3774808, 3783119, 7132377, 7144119, 8505272, 11013951, 11110893, 11118098
]);
for (const cue of markers) assert.deepEqual(activeLines(show, cue.start / 1000), [cue]);
assert.deepEqual(parseReference(srt), rows);
const reference = parseReference(JSON.stringify({ body: [
  { from: 1.7, to: 2.8, content: "A" }, { from: 0, to: 1.3, content: "B" },
  { from: 3, to: 5, content: "C" }, { from: 1.3, to: 1.4, content: "中文字幕" }
]}));
assert.deepEqual(overlappingLines(rows[0], reference), ["中文字幕", "A"]);
assert.deepEqual(overlappingLines(rows[1], reference), ["C"]);
for (const invalid of ["{}", '{"body":[]}', '{"body":[{"from":1,"to":0,"content":"X"}]}']) {
  assert.throws(() => parseReference(invalid));
}
let end = 0;
for (const cue of show) {
  const lines = cue.line.split("\n");
  assert.ok(cue.start >= end && cue.end <= 11896000, "Check stage timing at " + stamp(cue.start));
  assert.ok(lines.length <= 2 && lines.every(line => line.length <= 42), "Check line length at " + stamp(cue.start));
  assert.ok(cue.end - cue.start >= 1000 && cue.end - cue.start <= 7000, "Check duration at " + stamp(cue.start));
  end = cue.end;
}
const jpFile = readFileSync(new URL("../stage/subtitles/hunter-stage-3.ja-ruby.vtt", import.meta.url), "utf8");
const japanese = parse(jpFile);
const paired = pairTracks(show, parse(jpFile, { readings: true }));
assert.deepEqual(parse(toSrt(japanese)), japanese);
assert.deepEqual(parse(toVtt(japanese)), japanese);
assert.ok(paired.some(cue => cue.line.includes("♪") && cue.japanese.includes("<rt>")));
for (const [index, cue] of japanese.entries()) {
  const lines = cue.line.split("\n");
  assert.ok(lines.length <= 2 && lines.every(line => line.length <= 28), "Check Japanese line length at " + stamp(cue.start));
  assert.equal(cue.line.includes("♪"), show[index].line.includes("♪"), "Check song at " + stamp(cue.start));
}
console.log("Checked " + paired.length + " matching English and Japanese cues, lyrics and furigana for Stage 3.");
