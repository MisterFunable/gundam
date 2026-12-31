import assert from "node:assert/strict";
import { clips } from "../stage/clips.mjs";
import { activeLines, parse, stamp, toVtt } from "../stage/subtitles.mjs";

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
for (const invalid of ["", "WEBVTT\n", "00:02.100 --> 00:01.200\nBackwards", "01:60.000 --> 02:03.000\nBad time"]) {
  assert.throws(() => parse(invalid));
}
console.log("Checked " + clips.length + " stage clips, SRT and WebVTT import, export and seeking.");
