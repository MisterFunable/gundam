import { cueIndex, searchText, parse, stamp, toVtt, activeLines, pairTracks, rubyPattern, parseReference, unclearPassages, overlappingLines } from "./subtitles.mjs?v=20270102";

function japaneseLine(line) {
  const span = document.createElement("span");
  span.lang = "ja";
  let cursor = 0;
  for (const match of line.matchAll(rubyPattern)) {
    const ruby = document.createElement("ruby");
    const rt = document.createElement("rt");
    rt.textContent = match[2];
    ruby.append(match[1], rt);
    span.append(line.slice(cursor, match.index), ruby);
    cursor = match.index + match[0].length;
  }
  span.append(line.slice(cursor));
  return span;
}

export function setupReader(seek, connect) {
  const $ = id => document.getElementById(id);
  const input = $("file");
  const feedback = $("feedback");
  const output = $("current-line");
  const transcript = $("transcript");
  const languages = $("languages");
  const furigana = $("furigana");
  const songs = $("songs");
  const info = $("translation-info");
  const translate = $("translate");
  const pair = { sourceLanguage: "ja", targetLanguage: "en" };
  let rows = [], active = [], revision = 0, controller;
  let language = "en";

  const find = $("find-cue");
  const count = $("matches");
  let hits = [], position = -1;
  function findLines() {
    const query = searchText(find.value);
    for (const row of hits) row.button.classList.remove("match");
    hits = query ? rows.filter(row => row.searchText.includes(query)) : [];
    position = -1;
    for (const row of hits) row.button.classList.add("match");
    count.textContent = query ? (hits.length ? String(hits.length) : "No matches") : "";
    $("prev-match").disabled = $("next-match").disabled = !hits.length;
    // Preview the location while typing. Only seek on a deliberate jump.
    if (hits.length) transcript.scrollTop = hits[0].button.parentNode.offsetTop;
    else if (!query && rows.length) displayActive();
  }
  function moveMatch(step) {
    if (!hits.length) return;
    if (position < 0) position = step > 0 ? 0 : hits.length - 1;
    else position = (position + step + hits.length) % hits.length;
    count.textContent = (position + 1) + "/" + hits.length;
    const hit = hits[position];
    seek(hit.start / 1000);
    transcript.scrollTop = hit.button.parentNode.offsetTop - transcript.clientHeight / 3;
  }
  find.oninput = findLines;
  find.onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      moveMatch(event.shiftKey ? -1 : 1);
    }
  };
  $("prev-match").onclick = () => moveMatch(-1);
  $("next-match").onclick = () => moveMatch(1);

  function listSongs() {
    // Group nearby lyrics even when interrupted by dialogue or music cues.
    songs.length = 1;
    let previous = -Infinity;
    for (const row of rows) {
      if (!row.line.includes("♪")) continue;
      if (row.start - previous > 90000) {
        const japanese = language === "ja" && !!row.japanese;
        const text = japanese ? row.japanese.replace(rubyPattern, "$1") : row.line;
        const excerpt = text.split("♪")[1].trim().replace(/\s+/g, " ");
        const option = new Option(stamp(row.start).slice(0, 8) + " · " + excerpt, row.start);
        option.lang = japanese ? "ja" : "en";
        songs.add(option);
      }
      previous = row.start;
    }
    songs.hidden = songs.length === 1;
  }

  const markers = $("markers");
  const compare = $("compare");
  const toggle = $("gap-toggle");
  toggle.onclick = () => {
    markers.hidden = !markers.hidden;
    toggle.setAttribute("aria-expanded", String(!markers.hidden));
  };

  function listPassages() {
    const gaps = unclearPassages(rows);
    $("gaps").hidden = !gaps.length;
    toggle.textContent = "Review " + gaps.length + " unclear passages";
    const items = gaps.map(row => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.textContent = stamp(row.start).slice(0, 8);
      button.onclick = () => seek(row.start / 1000);
      li.append(button, document.createElement("output"));
      return li;
    });
    markers.querySelector("ol").replaceChildren(...items);
    compare.onchange = async () => {
      const file = compare.files[0];
      if (!file) return;
      const token = revision;
      const status = $("compare-status");
      for (const item of items) item.lastChild.textContent = "";
      if (file.size > 2000000) {
        status.textContent = "Choose a subtitle file under 2 MB.";
        return;
      }
      try {
        const text = await file.text();
        if (token !== revision || file !== compare.files[0]) return;
        const reference = parseReference(text);
        let count = 0;
        gaps.forEach((row, i) => {
          const lines = overlappingLines(row, reference);
          if (lines.length) count++;
          items[i].lastChild.textContent = lines.join(" ") || "No overlap";
        });
        status.textContent = count + " of " + gaps.length + " overlap in time. Check the edition and wording before relying on a match.";
      } catch {
        if (token === revision) status.textContent = "Couldn’t read this track. Choose a timed SRT, WebVTT or Bilibili subtitle file.";
      }
    };
  }

  function clear() {
    revision++;
    controller?.abort();
    input.value = compare.value = "";
    $("gaps").hidden = markers.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    markers.querySelector("ol").replaceChildren();
    $("compare-status").textContent = "";
    compare.onchange = null;
    output.hidden = $("tools").hidden = $("save").hidden = true;
    languages.hidden = songs.hidden = true;
    songs.length = 1;
    $("clear").hidden = false;
    translate.hidden = true;
    translate.disabled = false;
    translate.textContent = "Translate Japanese to English";
    transcript.replaceChildren();
    active = [];
    rows = [];
    find.value = "";
    findLines();
    feedback.textContent = output.textContent = info.textContent = "";
  }

  function displayActive() {
    output.replaceChildren(...active.map(row => row.text.cloneNode(true)));
    output.hidden = !active.length && !$("import").hidden;
    const li = active[0]?.button.parentNode;
    if (li && !find.value && (li.offsetTop < transcript.scrollTop || li.offsetTop + li.offsetHeight > transcript.scrollTop + transcript.clientHeight)) {
      transcript.scrollTop = li.offsetTop - transcript.clientHeight / 3;
    }
  }

  function follow(seconds) {
    if (!rows.length || !Number.isFinite(seconds)) return;
    const now = activeLines(rows, seconds);
    if (now.length === active.length && now.every((item, i) => item === active[i])) return;
    active.forEach(row => row.button.removeAttribute("aria-current"));
    active = now;
    active.forEach(row => row.button.setAttribute("aria-current", "true"));
    displayActive();
  }

  function setLanguage(value) {
    language = value;
    // Wait to build the reading annotations until Japanese is requested.
    if (language !== "en" && !rows[0].text.querySelector('[lang="ja"]')) {
      for (const row of rows) row.text.append(japaneseLine(row.japanese));
    }
    if (songs.length === 1 || $("guide").dataset.language !== language) listSongs();
    $("guide").dataset.language = language;
    $("guide").classList.toggle("no-readings", !furigana.checked);
    for (const button of languages.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.lang === language));
    }
    furigana.disabled = language === "en";
    displayActive();
  }
  for (const button of languages.querySelectorAll("button")) {
    button.onclick = () => setLanguage(button.dataset.lang);
  }
  furigana.onchange = () => setLanguage(language);
  songs.onchange = () => {
    if (!songs.value) return;
    seek(Number(songs.value) / 1000);
    songs.value = "";
  };

  function show(cues, bundled = false) {
    find.value = "";
    findLines();
    rows = cues;
    active = [];
    output.hidden = false;
    output.textContent = "";
    transcript.replaceChildren(...rows.map(row => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      const time = document.createElement("time");
      time.textContent = stamp(row.start).slice(0, 8).replace(/^00:/, "");
      row.text = document.createElement("span");
      row.text.className = "cue";
      const line = document.createElement("span");
      if (bundled) line.lang = "en";
      line.textContent = row.line;
      row.text.append(line);
      button.append(time, row.text);
      button.onclick = () => seek(row.start / 1000);
      row.searchText = cueIndex(row);
      row.button = button;
      li.append(button);
      return li;
    }));
    $("tools").hidden = false;
    $("clear").hidden = bundled;
    if (bundled) {
      listPassages();
      languages.hidden = !rows[0].japanese;
      if (languages.hidden) {
        $("guide").dataset.language = "en";
        listSongs();
      } else setLanguage(language);
    }
    feedback.textContent = bundled ? "" : rows.length + " cues loaded. Select a time to jump to that line.";
    connect();
  }

  async function track(id) {
    const response = await fetch($(id).href);
    if (!response.ok) throw new Error("Subtitle file unavailable");
    return parse(await response.text(), { readings: id === "japanese" });
  }

  async function loadPerformance() {
    const token = revision;
    feedback.textContent = "Loading subtitles…";
    const [english, japanese] = await Promise.allSettled([track("english"), track("japanese")]);
    if (token !== revision) return;
    if (english.status === "rejected") {
      feedback.textContent = "Couldn’t load the transcript. Try the subtitle downloads above.";
      return;
    }
    let paired;
    try {
      if (japanese.status === "fulfilled") paired = pairTracks(english.value, japanese.value);
    } catch {
      // A cached older track may have different timing during a deployment.
    }
    show(paired || english.value, true);
    if (!paired) feedback.textContent = "Japanese couldn’t sync. Reload or use the Japanese downloads above.";
  }

  $("clear").onclick = clear;
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    clear();
    const token = revision;
    if (file.size > 2000000) {
      feedback.textContent = "Choose a subtitle file under 2 MB.";
      return;
    }
    try {
      const text = await file.text();
      if (token !== revision) return;
      show(parse(text));
    } catch {
      if (token === revision) feedback.textContent = "Couldn’t read the file. Choose a UTF-8 SRT or WebVTT file with timestamps.";
      return;
    }
    // Translation is opt-in. Do not upload a transcript to a fallback service.
    const supported = window.Translator && await Translator.availability(pair).catch(() => "unavailable");
    if (token !== revision) return;
    translate.hidden = !supported || supported === "unavailable";
    info.textContent = translate.hidden ? "This browser doesn’t offer local Japanese-to-English translation. You can load a translated file instead." :
      "Machine translation runs on your device and may download a language pack. Check names and timing before sharing.";
  };

  translate.onclick = async () => {
    if (controller && !controller.signal.aborted) {
      controller.abort();
      translate.textContent = "Translate Japanese to English";
      info.textContent = "Translation cancelled. The original file is still loaded.";
      return;
    }
    const token = revision;
    controller = new AbortController();
    const { signal } = controller;
    translate.textContent = "Cancel translation";
    info.textContent = "Preparing the language pack…";
    let translator;
    try {
      translator = await Translator.create({
        ...pair, signal,
        monitor(m) {
          m.addEventListener("downloadprogress", event => {
            if (!signal.aborted) info.textContent = "Downloading the language pack · " + Math.round(event.loaded * 100) + "%";
          });
        }
      });
      const english = [];
      for (const { start, end, line } of rows) {
        if (signal.aborted) return;
        info.textContent = "Translating " + (english.length + 1) + " of " + rows.length + "…";
        english.push({ start, end, line: await translator.translate(line, { signal }) });
      }
      if (token !== revision || signal.aborted) return;
      show(english);
      translate.hidden = true;
      $("save").hidden = false;
      info.textContent = "English machine translation · Review before sharing.";
    } catch {
      if (token !== revision || signal.aborted) return;
      info.textContent = "Translation failed. Your original timing and text are still loaded.";
      translate.textContent = "Translate Japanese to English";
      controller = null;
    } finally {
      translator?.destroy();
    }
  };
  $("save").onclick = () => {
    const url = URL.createObjectURL(new Blob([toVtt(rows)], {type:"text/vtt"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = "hunter-" + (location.hash.slice(1) || "clip-1") + ".en.vtt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return { clear, follow, loadPerformance, hasFile: () => !!rows.length };
}
