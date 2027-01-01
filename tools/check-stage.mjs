import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clips } from "../stage/clips.mjs";
import { activeLines, pairTracks, parse, stamp, toSrt, toVtt } from "../stage/subtitles.mjs";

assert.ok(clips.length);
assert.equal(new Set(clips.map(c => c.youtube)).size, clips.length);
for (const [index, clip] of clips.entries()) {
  assert.equal(clip.part, index + 1);
  assert.ok(clip.title && clip.japanese && clip.category);
  assert.ok(Number.isInteger(clip.seconds) && clip.seconds > 0);
  assert.match(clip.youtube, /^[a-zA-Z0-9_-]{11}$/);
  assert.equal(new URL(clip.bilibili).searchParams.get("p"), String(clip.part));
  assert.ok(["", "ja", "en", "ja,en"].includes(clip.captions));
}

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

const file = readFileSync(new URL("../stage/subtitles/hunter-stage-3.en.vtt", import.meta.url), "utf8");
const show = parse(file);
assert.equal(toVtt(show), file);
assert.deepEqual(parse(toSrt(show)), show);
assert.ok(show[0].start < 5000 && show.at(-1).end >= 11878000);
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
