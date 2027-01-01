import { parse, stamp, toVtt, activeLines } from "./subtitles.mjs";

export function setupReader(seek, connect) {
  const $ = id => document.getElementById(id);
  const input = $("file");
  const feedback = $("feedback");
  const output = $("current-line");
  const transcript = $("transcript");
  const info = $("translation-info");
  const translate = $("translate");
  const pair = { sourceLanguage: "ja", targetLanguage: "en" };
  let rows = [], active = [], revision = 0, controller;

  function clear() {
    revision++;
    controller?.abort();
    input.value = "";
    output.hidden = $("tools").hidden = $("save").hidden = true;
    $("clear").hidden = false;
    translate.hidden = true;
    translate.disabled = false;
    translate.textContent = "Translate Japanese to English";
    transcript.replaceChildren();
    active = [];
    rows = [];
    feedback.textContent = output.textContent = info.textContent = "";
  }

  function follow(seconds) {
    if (!rows.length || !Number.isFinite(seconds)) return;
    const now = activeLines(rows, seconds);
    if (now.length === active.length && now.every((item, i) => item === active[i])) return;
    active.forEach(row => row.button.removeAttribute("aria-current"));
    active = now;
    output.textContent = now.map(row => row.line).join("\n");
    output.hidden = !now.length && !$("import").hidden;
    now.forEach(row => row.button.setAttribute("aria-current", "true"));
    const li = now[0]?.button.parentNode;
    if (li && (li.offsetTop < transcript.scrollTop || li.offsetTop + li.offsetHeight > transcript.scrollTop + transcript.clientHeight)) {
      transcript.scrollTop = li.offsetTop - transcript.clientHeight / 3;
    }
  }

  function show(cues, bundled = false) {
    rows = cues;
    active = [];
    output.hidden = false;
    output.textContent = "";
    transcript.replaceChildren(...rows.map(row => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      const time = document.createElement("time");
      time.textContent = stamp(row.start).slice(0, 8).replace(/^00:/, "");
      button.append(time, row.line);
      button.onclick = () => seek(row.start / 1000);
      row.button = button;
      li.append(button);
      return li;
    }));
    $("tools").hidden = false;
    $("clear").hidden = bundled;
    feedback.textContent = bundled ? "" : rows.length + " cues loaded. Select a time to jump to that line on YouTube.";
    connect();
  }

  async function loadEnglish() {
    const token = revision;
    feedback.textContent = "Loading English subtitles…";
    try {
      const response = await fetch($("english").href);
      if (!response.ok) throw new Error("Subtitle file unavailable");
      const text = await response.text();
      if (token === revision) show(parse(text), true);
    } catch {
      if (token === revision) feedback.textContent = "Couldn’t load the transcript. Try the subtitle downloads above.";
    }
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
    a.download = "hunter-stage-3-" + (location.hash.slice(1) || "clip-1") + ".en.vtt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return { clear, follow, loadEnglish, hasFile: () => !!rows.length };
}
