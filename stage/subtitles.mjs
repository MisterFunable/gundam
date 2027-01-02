// A small plain-text SRT/WebVTT reader. Treat imported text as data, never HTML.
function milliseconds(stamp) {
  const match = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(stamp);
  if (!match) throw new Error("Invalid subtitle timestamp");
  const [, h = 0, m, s, ms] = match;
  return ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms);
}

// The bundled Japanese track only accepts kanji with a hiragana reading.
// Never interpret arbitrary markup from imported subtitle files.
export const rubyPattern = /<ruby>([一-龯々]+)<rt>([ぁ-ゖー]+)<\/rt><\/ruby>/gu;

export function parse(text, { readings = false } = {}) {
  const rows = [];
  for (const block of text.trim().replace(/\r\n?/g, "\n").split(/\n[ \t]*\n+/)) {
    if (/^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(block)) continue;
    const lines = block.split("\n");
    if (!lines[0].includes("-->")) lines.shift();
    const timing = /^(\S+)\s+-->\s+(\S+)/.exec(lines.shift() || "");
    if (!timing) throw new Error("Missing cue timing");
    const start = milliseconds(timing[1]), end = milliseconds(timing[2]);
    const raw = lines.join("\n").trim();
    if (readings && /[<>]/.test(raw.replace(rubyPattern, ""))) throw new Error("Invalid ruby markup");
    const line = readings ? raw : raw.replace(/<rt>[^<]*<\/rt>/gi, "").replace(/<[^>]*>/g, "").trim()
      .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    if (!line || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= end) throw new Error("Invalid cue");
    rows.push({ start, end, line });
  }
  if (!rows.length) throw new Error("Empty subtitles");
  return rows.sort((a, b) => a.start - b.start);
}

export function pairTracks(english, japanese) {
  if (english.length !== japanese.length) throw new Error("Unequal subtitle counts");
  return english.map((cue, i) => {
    const other = japanese[i];
    if (cue.start !== other.start || cue.end !== other.end) throw new Error("Unequal cue timing");
    return { ...cue, japanese: other.line };
  });
}

export function stamp(ms) {
  const pad = n => String(Math.floor(n)).padStart(2, "0");
  return pad(ms / 3600000) + ":" + pad(ms / 60000 % 60) + ":" + pad(ms / 1000 % 60) + "." + String(ms % 1000).padStart(3, "0");
}

export function toVtt(rows, { readings = false } = {}) {
  return "WEBVTT\n\n" + rows.map(({start, end, line}) =>
    stamp(start) + " --> " + stamp(end) + "\n" +
    (readings ? line : line.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"))
  ).join("\n\n") + "\n";
}

export function toSrt(rows) {
  const time = ms => stamp(ms).replace(".", ",");
  return rows.map(({start, end, line}, index) =>
    `${index + 1}\n${time(start)} --> ${time(end)}\n${line}\n`
  ).join("\n");
}

export function activeLines(rows, seconds) {
  const time = seconds * 1000;
  return rows.filter(row => row.start <= time && time < row.end);
}


// Public subtitle labels do not include any dialogue. Compare only a track
// supplied by the reader, keeping its text separate from the published cues.
export function parseReference(text) {
  if (!text.trimStart().startsWith("{")) return parse(text);
  const { body } = JSON.parse(text.trim());
  if (!Array.isArray(body) || !body.length) throw new Error("Empty Bilibili track");
  return body.map(({ from, to, content }) => {
    const start = Math.round(from * 1000), end = Math.round(to * 1000);
    if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) || start < 0 || end <= start || typeof content !== "string" || !content.trim()) {
      throw new Error("Invalid Bilibili cue");
    }
    return { start, end, line: content.trim() };
  }).sort((a, b) => a.start - b.start);
}

export function unclearPassages(rows) {
  return rows.filter(row => /^\[(Singing|Singing trails off|Words unclear)\]$/.test(row.line));
}

export function overlappingLines(cue, reference) {
  return reference.filter(row => row.start < cue.end && cue.start < row.end).map(row => row.line);
}

// Readers can type the written Japanese or its pronunciation, in either kana.
export function searchText(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,
    ch => String.fromCharCode(ch.charCodeAt(0) - 96)).replace(/[\s\p{P}]/gu, "");
}

export function cueIndex(row) {
  const ja = row.japanese || "";
  return [row.line, ja.replace(rubyPattern, "$1"), ja.replace(rubyPattern, "$2")].map(searchText).join("\n");
}
