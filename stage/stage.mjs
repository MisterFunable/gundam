import { captionLink, castRemarksTime, productions, resolve, route } from "./productions.mjs?v=20270102";
import { setupReader } from "./reader.mjs?v=20270102";

const $ = id => document.getElementById(id);
const playlist = $("playlist");
const screen = $("screen");
const theatre = $("theatre");
const subtitles = document.querySelector(".subtitle");
const downloadLinks = $("downloads").querySelectorAll("a[download]");
const reader = setupReader(seek, connect);
let show, clip, part, frame, player, ticker, pendingSeek, local;
let clips = [];
const pad = n => String(n).padStart(2, "0");
const runtime = seconds => (seconds >= 3600 ? Math.floor(seconds / 3600) + ":" + pad(Math.floor(seconds / 60) % 60) :
  Math.floor(seconds / 60)) + ":" + pad(seconds % 60);
const title = entry => entry.category === "Cast" ? "Meet the cast · " + entry.title : entry.title;
const normalize = s => s.normalize("NFKC").toLowerCase().replaceAll(" ", "");
const languages = {ja: "Japanese", en: "English", "ja,en": "Japanese + English", hi: "Hindi", hy: "Armenian"};

for (const item of productions) {
  const link = document.createElement("a");
  link.dataset.production = item.id;
  const year = document.createElement("small");
  year.textContent = item.year;
  if (item.clips) {
    const name = document.createElement("b");
    name.textContent = item.label;
    const arc = document.createElement("span");
    arc.textContent = item.title;
    link.append(name, year, arc);
    $("stages").append(link);
  } else {
    link.append(year, item.label);
    $("classics").append(link);
  }
}
$("productions").hidden = false;

function configure() {
  clips = show.clips || [];
  const edition = show.clips ? "The " + show.label : show.year === "2004" ? "Real Stage" : "The Musical";
  $("edition").textContent = edition;
  document.querySelector(".meta").textContent = show.dates;
  document.title = show.title + " · HUNTER×HUNTER " + edition + " · Mechenable Stages";
  $("official").hidden = !clips.length && show.full[0][1] === show.site;
  $("official").href = show.site;
  $("official").textContent = clips.length ? "Official site ↗" : "Production notes ↗";
  $("collection").hidden = !show.collection;
  if (show.collection) $("collection").href = show.collection;
  $("downloads").hidden = !show.bundled;
  $("downloads").querySelector("summary").textContent = show.captionCredit ? "Download drafts" : "Download subtitles";
  document.querySelector(".modes").hidden = !show.full || !clips.length;

  if (clips.length) $("clips-link").href = route(show, clips[0]);
  $("show-link").textContent = show.bundled ? "Full show · EN / 日本語" : "Full show";
  $("clips-link").textContent = "Clips (" + clips.length + ")";
  $("search").value = $("category").value = "";
  $("categories").replaceChildren(...Array.from(new Set(clips.map(item => item.category)), name => new Option(name, name)));
  playlist.scrollTop = 0;
  list();
}

function configureTiming() {
  $("timeline").hidden = !!clip || !show.splitAt;
  $("part").value = part || "";
  if (show.full) $("show-link").href = route(show, undefined, part);
  if (show.bundled) {
    const stem = "subtitles/hunter-" + show.id + (part ? "-part-" + part : "");
    for (const link of downloadLinks) link.href = stem + "." + link.dataset.format;
  }
  const links = (show.full || show.schedule).flatMap(([name, url]) => {
    if (show.splitAt && !part && url === show.captionSource) {
      return [1, 2].map(n => ["Bilibili · Part " + n, url + "?p=" + n]);
    }
    return [[name, url]];
  });
  const watch = $("watch-links");
  watch.replaceChildren();
  $("sources").replaceChildren(...links.map(([name, url]) => {
    const a = document.createElement("a");
    if (part && url === show.captionSource) {
      name = "Bilibili · Part " + part;
      url += "?p=" + part;
    }
    if (url.startsWith("https://www.bilibili.com/")) a.className = "watch-source";
    a.textContent = name + " ↗";
    a.href = url;
    a.rel = "noopener";
    a.target = "_blank";
    if (!clip && a.classList.contains("watch-source") && show.bundled) {
      const button = a.cloneNode();
      button.textContent = (show.splitAt ? name : "Watch on Bilibili") + " ↗";
      watch.append(button);
    }
    return a;
  }));
  watch.hidden = !watch.childElementCount;
}
$("part").onchange = () => {
  location.hash = route(show, undefined, Number($("part").value));
};

function list() {
  const filter = $("category").value;
  const q = normalize($("search").value);
  const results = clips.filter(item => (!filter || filter === item.category || (item.captions || "none").split(",").includes(filter)) &&
    normalize([item.part, title(item), item.japanese, item.category, item.credit].join(" ")).includes(q));
  $("empty").hidden = results.length > 0;
  $("count").textContent = results.length + " of " + clips.length;
  playlist.replaceChildren(...results.map(item => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.href = route(show, item);
    if (item === clip) link.setAttribute("aria-current", "true");
    const num = document.createElement("small");
    num.textContent = pad(item.part);
    const name = document.createElement("span");
    name.textContent = title(item);
    const ja = document.createElement("span");
    ja.lang = "ja";
    ja.textContent = item.japanese;
    name.append(ja);
    const duration = document.createElement("time");
    duration.dateTime = "PT" + item.seconds + "S";
    duration.textContent = runtime(item.seconds);
    link.append(num, name, duration);
    li.append(link);
    return li;
  }));
}
$("search").oninput = $("category").onchange = list;
$("reset").onclick = () => {
  $("search").value = $("category").value = "";
  list();
  $("search").focus();
};

function select() {
  const next = resolve(location.hash);
  if (next.show === show && next.clip === clip && next.part === part) return;
  const changed = !!show;
  const newShow = show !== next.show;
  unload();
  reader.clear();
  show = next.show;
  clip = next.clip;
  part = next.part;
  if (newShow) configure();
  configureTiming();

  for (const link of $("productions").querySelectorAll("a")) {
    const item = productions.find(item => item.id === link.dataset.production);
    const goToFull = item.full && (!clip || item !== show);
    link.href = route(item, goToFull ? undefined : item.clips?.[0]);
    if (item === show) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const full = !clip;
  const bundled = full && !!show.bundled;
  const words = show.title.split(" ");
  screen.querySelector(".spotlight i").textContent = words.shift();
  screen.querySelector(".spotlight span").textContent = words.join(" ");
  screen.querySelector(".spotlight").classList.toggle("long", show.title.length > 16);
  $("ticket").textContent = part ? "PART " + part : full ? "FULL SHOW" : "CLIP " + pad(clip.part);
  const cut = part && Math.round(show.splitAt / 1000);
  const seconds = clip ? clip.seconds : part === 1 ? cut : part === 2 ? show.seconds - cut : show.seconds;
  screen.querySelector(".runtime").textContent = seconds ? runtime(seconds) : show.year;
  $("type").textContent = part ? "Performance · Part " + part : full ? "Full performance" : show.schedule ? "Part 1 · " + clip.category : clip.category;
  $("current-title").textContent = full ? show.title : title(clip);
  $("ja").textContent = full ? show.japanese : clip.japanese;
  $("youtube").hidden = $("load").hidden = $("library").hidden = $("clip-nav").hidden = full;
  $("open-local").hidden = !full;
  if (full && !show.bundled) $("watch-links").before($("open-local"));
  else $("share").before($("open-local"));
  $("import").hidden = bundled;
  $("show-note").hidden = !bundled || !!show.captionCredit;
  $("draft-note").hidden = !bundled || !show.captionCredit;
  const remarks = bundled ? castRemarksTime(show, part) : null;
  $("cast-remarks").hidden = remarks === null;
  $("cast-remarks").onclick = remarks === null ? null : () => seek(remarks / 1000);
  if (bundled && show.captionCredit) {
    $("draft-note").textContent = "Machine-assisted drafts from Chinese captions " + show.captionCredit +
      " on Bilibili. We checked selected dialogue against Japanese captions" +
      (remarks === null ? "." : " and the cast remarks against the Japanese audio.");
  }
  $("listing-note").hidden = !full || !!show.captionCredit;
  $("bilibili").hidden = !clip?.bilibili;
  if (!clip?.bilibili) $("bilibili").removeAttribute("href");
  $("share").textContent = full ? "Copy show link" : "Copy clip link";
  $("guide").classList.toggle("full", full);
  (full ? $("guide") : document.querySelector(".viewer")).append(subtitles);
  subtitles.open = full;
  resetLineLink();
  $("notice").textContent = "";
  $("downloads").open = false;
  $("clips-link").removeAttribute("aria-current");
  $("show-link").removeAttribute("aria-current");
  $(full ? "show-link" : "clips-link").setAttribute("aria-current", "page");
  document.querySelector(".credit").textContent = full ? "" : "YouTube · " + clip.credit;
  $("file-help").textContent = full ? "Files stay in this tab. Switching productions clears them." :
    "Load YouTube to follow along. Switching clips clears the file.";
  if (full) {
    $("youtube").removeAttribute("href");
    $("cc").textContent = show.captionCredit ? "Study draft" : bundled ? "Fan translation" : "SRT / WebVTT";
    $("advice").textContent = bundled ? "Choose a line to read it, or open a local video to follow along." :
      "Bring your own subtitles for this production. Open a local video to sync them as you watch.";
    if (show.captionSource) $("advice").textContent = "Select a line to check it on Bilibili, or open a local video to sync.";
    if (show.splitAt) $("advice").textContent = part ?
      "Select a line to check it on Bilibili, or open Part " + part + " locally." :
      "Select a line to check it on Bilibili. For separate files, choose a part under Timing.";
    if (bundled) reader.loadPerformance();
  } else {
    $("clips-link").href = route(show, clip);
    $("youtube").href = clip.url;
    if (clip.bilibili) $("bilibili").href = clip.bilibili;
    const index = clips.indexOf(clip);
    $("previous").href = route(show, clips.at(index - 1));
    $("next").href = route(show, clips[(index + 1) % clips.length]);
    $("cc").textContent = clip.captions ? languages[clip.captions] + " · Auto CC" : "No listed CC";
    $("advice").textContent = !clip.captions ? "YouTube lists no captions for this clip." :
      clip.captions.includes("en") ? "Use YouTube’s CC menu to select English. Automatic captions can mishear names." :
      clip.captions === "ja" ? "For English on YouTube, open Settings → Subtitles/CC → Auto-translate → English, where available." :
      "YouTube may have misidentified the spoken language. Check the CC menu for options.";
  }
  playlist.querySelector("[aria-current]")?.removeAttribute("aria-current");
  const current = playlist.querySelector('a[href="' + route(show, clip) + '"]');
  if (current) {
    current.setAttribute("aria-current", "true");
    const row = current.parentNode;
    if (row.offsetTop < playlist.scrollTop || row.offsetTop + row.offsetHeight > playlist.scrollTop + playlist.clientHeight) {
      playlist.scrollTop = row.offsetTop - playlist.clientHeight / 3;
    }
  }
  if (changed) $(newShow ? "productions" : "performance").scrollIntoView({ block: "nearest" });
}

document.addEventListener("click", event => {
  if (!$("downloads").contains(event.target)) $("downloads").open = false;
});
$("downloads").onkeydown = event => {
  if (event.key !== "Escape") return;
  $("downloads").open = false;
  $("downloads").querySelector("summary").focus();
};

$("share").onclick = async () => {
  const link = new URL(route(show, clip, part), location.href).href;
  try {
    await navigator.clipboard.writeText(link);
    $("notice").textContent = "Link copied.";
  } catch {
    $("notice").textContent = link;
  }
};

function unload() {
  clearInterval(ticker);
  player?.destroy();
  if (local) {
    local.pause();
    URL.revokeObjectURL(local.src);
    local = null;
  }
  $("mount").replaceChildren();
  $("fullscreen").hidden = true;
  $("poster").hidden = false;
  $("choose-video").hidden = true;
  player = frame = pendingSeek = null;
}

// Only attach the IFrame API when we have subtitles to sync.
// YouTube handles its own CC, playback and seeking for all other visits.
let api;
function connect() {
  if (local) {
    reader.follow(local.currentTime);
    return;
  }
  if (!frame || !reader.hasFile() || player) return;
  $("fullscreen").hidden = !document.fullscreenEnabled;
  if (!api) {
    api = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = resolve;
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = reject;
      document.head.append(script);
    });
  }
  const target = frame;
  api.then(() => {
    if (target !== frame || player || !reader.hasFile()) return;
    player = new YT.Player(target, { events: {
      onReady({ target }) {
        if (target !== player) return;
        if (pendingSeek !== null) seek(pendingSeek);
        ticker = window.setInterval(() => reader.follow(target.getCurrentTime()), 120);
      },
      onError() { $("notice").textContent = "Player unavailable. Try opening the video on YouTube."; }
    }});
  }).catch(() => {
    api = null;
    if (target === frame) $("notice").textContent = "Subtitle sync could not connect. You can still read the file below.";
  });
}

function load() {
  if (frame || local || !clip) return;
  const url = new URL("https://www.youtube-nocookie.com/embed/" + clip.youtube);
  url.search = new URLSearchParams({ playsinline: 1, enablejsapi: 1, origin: location.origin });
  if (clip.captions && /ja|en/.test(clip.captions)) {
    url.searchParams.set("cc_lang_pref", clip.captions.includes("en") ? "en" : "ja");
    url.searchParams.set("cc_load_policy", "1");
  }
  frame = document.createElement("iframe");
  frame.src = url;
  frame.title = title(clip) + " on YouTube";
  frame.allowFullscreen = true;
  $("mount").append(frame);
  $("poster").hidden = true;
  $("fullscreen").hidden = !reader.hasFile() || !document.fullscreenEnabled;
  frame.focus({preventScroll:true});
  connect();
}

function resetLineLink() {
  $("advice").hidden = false;
  $("check-line").hidden = true;
  $("check-line").removeAttribute("href");
}

// Keep the reference on the selected line, even as a local video plays on.
function seek(seconds) {
  const source = !clip && captionLink(show, Math.round(seconds * 1000), part);
  if (source) {
    const link = $("check-line");
    link.href = source.href;
    link.textContent = "Check on Bilibili · " + (source.page ? "Part " + source.page + " · " : "") +
      runtime(source.seconds) + " ↗";
    link.hidden = false;
    $("advice").hidden = true;
  }
  // Show a selected passage immediately, even while the player is loading.
  reader.follow(seconds);
  if (local || !clip) {
    if (local) local.currentTime = seconds;
    theatre.scrollIntoView({block:"nearest"});
    return;
  }
  load();
  if (player?.seekTo) {
    player.seekTo(seconds, true);
    pendingSeek = null;
  } else pendingSeek = seconds;
  theatre.scrollIntoView({block:"nearest"});
}
$("open-local").onclick = $("choose-video").onclick = () => $("video-file").click();
$("video-file").onchange = () => {
  const file = $("video-file").files[0];
  if (!file || clip) return;
  $("video-file").value = "";
  unload();
  resetLineLink();
  const video = document.createElement("video");
  local = video;
  video.controls = video.playsInline = true;
  video.src = URL.createObjectURL(file);
  for (const event of ["timeupdate", "seeked", "pause", "loadedmetadata"]) {
    video.addEventListener(event, () => {
      if (local === video) reader.follow(video.currentTime);
    });
  }
  video.onerror = () => {
    if (local !== video) return;
    unload();
    $("open-local").hidden = false;
    $("notice").textContent = "Couldn’t play this file. Try a video format supported by your browser.";
  };
  $("notice").textContent = "";
  $("mount").append(video);
  $("choose-video").hidden = false;
  $("open-local").hidden = true;
  $("poster").hidden = true;
  $("fullscreen").hidden = !document.fullscreenEnabled;
};
$("fullscreen").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else theatre.requestFullscreen().catch(() => { $("fullscreen").hidden = true; });
};
theatre.onfullscreenchange = () => {
  $("fullscreen").textContent = document.fullscreenElement === theatre ? "Exit full screen" : "Full screen with subtitles";
};
$("load").onclick = load;
window.addEventListener("hashchange", select);
window.addEventListener("pagehide", unload);
$("guide").hidden = false;
select();
