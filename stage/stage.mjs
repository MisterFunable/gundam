import { clips } from "./clips.mjs";
import { setupReader } from "./reader.mjs";

const $ = id => document.getElementById(id);
const playlist = $("playlist");
const screen = $("screen");
const theatre = $("theatre");
const subtitles = document.querySelector(".subtitle");
const reader = setupReader(seek, connect);
let clip, frame, player, ticker, pendingSeek, local;
const pad = n => String(n).padStart(2, "0");
const hash = entry => entry === performanceVideo ? "#full-performance" : "#clip-" + entry.part;
const runtime = seconds => (seconds >= 3600 ? Math.floor(seconds / 3600) + ":" + pad(Math.floor(seconds / 60) % 60) :
  Math.floor(seconds / 60)) + ":" + pad(seconds % 60);
const title = entry => entry.category === "Cast" ? "Meet the cast · " + entry.title : entry.title;
const normalize = s => s.normalize("NFKC").toLowerCase().replaceAll(" ", "");

// The YouTube screening expires. Keep the transcript and downloads available.
const performanceVideo = {
  title: "Greed Island", category: "Full performance", japanese: "グリードアイランド編",
  credit: "Jump Channel", youtube: "w27iJgCou_Y", seconds: 11896, captions: "ja",
  url: "https://www.youtube.com/watch?v=w27iJgCou_Y"
};
const cutoff = Date.parse($("performance").querySelector("time").dateTime);
const expired = () => clip === performanceVideo && Date.now() >= cutoff;
function updateAvailability() {
  const ended = expired();
  $("youtube").hidden = $("load").hidden = ended;
  if (ended) $("youtube").removeAttribute("href");
  $("ended").hidden = !ended;
  if (clip === performanceVideo) $("advice").textContent = ended ?
    "Select a line to read it. Open your own video to follow along." :
    "Select a time to jump to that line. Subtitles follow the video as you pause or skip.";
}
function checkBroadcast() {
  const remaining = cutoff - Date.now();
  if (remaining > 0) return setTimeout(checkBroadcast, Math.min(remaining, 3600000));
  $("window").textContent = "YouTube screening ended";
  if (frame && clip === performanceVideo) unload();
  updateAvailability();
}
checkBroadcast();

for (const category of new Set(clips.map(item => item.category))) {
  $("categories").append(new Option(category, category));
}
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
    link.href = hash(item);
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
  const full = location.hash === hash(performanceVideo);
  const entry = full ? performanceVideo : clips.find(item => hash(item) === location.hash) || clips[0];
  const changed = !!clip;
  if (entry === clip) return;
  unload();
  reader.clear();
  clip = entry;
  $("ticket").textContent = full ? "FULL SHOW" : "CLIP " + pad(clip.part);
  const short = clip.category === "Shorts";
  screen.querySelector(".spotlight i").textContent = short ? "Stage" : "Greed";
  screen.querySelector(".spotlight span").textContent = short ? "Shorts" : "Island";
  screen.querySelector(".runtime").textContent = runtime(clip.seconds);
  $("type").textContent = clip.category;
  $("current-title").textContent = title(clip);
  $("ja").textContent = clip.japanese;
  $("youtube").href = clip.url;
  $("library").hidden = $("import").hidden = $("bilibili").hidden = $("clip-nav").hidden = $("show-link").hidden = full;
  $("clips-link").hidden = $("choose-video").hidden = $("show-note").hidden = !full;
  $("share").textContent = full ? "Copy show link" : "Copy clip link";
  $("guide").classList.toggle("full", full);
  (full ? $("guide") : document.querySelector(".viewer")).append(subtitles);
  subtitles.open = full;
  $("notice").textContent = "";
  document.querySelector(".credit").textContent = "YouTube · " + clip.credit;
  if (full) {
    $("cc").textContent = "Fan translation";
    reader.loadPerformance();
  } else {
    $("bilibili").href = clip.bilibili;
    const index = clips.indexOf(clip);
    $("previous").href = hash(clips.at(index - 1));
    $("next").href = hash(clips[(index + 1) % clips.length]);
    const languages = {ja: "Japanese", en: "English", "ja,en": "Japanese + English"};
    $("cc").textContent = clip.captions ? languages[clip.captions] + " · Auto CC" : "No listed CC";
    $("advice").textContent = !clip.captions ? "YouTube lists no captions for this clip." :
      clip.captions.includes("en") ? "Use YouTube’s CC menu to select English. Automatic captions can mishear names." :
      "For English on YouTube, open Settings → Subtitles/CC → Auto-translate → English, where available.";
  }
  updateAvailability();
  const old = playlist.querySelector("[aria-current]");
  old?.removeAttribute("aria-current");
  const current = playlist.querySelector('a[href="' + hash(clip) + '"]');
  if (current) {
    current.setAttribute("aria-current", "true");
    const row = current.parentNode;
    if (row.offsetTop < playlist.scrollTop || row.offsetTop + row.offsetHeight > playlist.scrollTop + playlist.clientHeight) {
      playlist.scrollTop = row.offsetTop - playlist.clientHeight / 3;
    }
  }
  if (changed) $("performance").scrollIntoView({block:"nearest"});
}

$("share").onclick = async () => {
  const link = new URL(hash(clip), location.href).href;
  try {
    await navigator.clipboard.writeText(link);
    $("notice").textContent = "Clip link copied.";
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
  player = frame = pendingSeek = null;
}

// Only attach the IFrame API when we have subtitles to sync.
// YouTube handles its own CC, playback and seeking for all other visits.
let api;
function connect() {
  if (!frame || !reader.hasFile() || player) return;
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
  if (frame || local || expired()) return;
  const url = new URL("https://www.youtube-nocookie.com/embed/" + clip.youtube);
  url.search = new URLSearchParams({ playsinline: 1, enablejsapi: 1, origin: location.origin });
  if (clip !== performanceVideo) {
    url.searchParams.set("cc_lang_pref", clip.captions.includes("en") ? "en" : "ja");
    url.searchParams.set("cc_load_policy", "1");
  }
  frame = document.createElement("iframe");
  frame.src = url;
  frame.title = title(clip) + " on YouTube";
  frame.allowFullscreen = true;
  $("mount").append(frame);
  $("poster").hidden = true;
  $("fullscreen").hidden = clip !== performanceVideo || !document.fullscreenEnabled;
  frame.focus({preventScroll:true});
  connect();
}

function seek(seconds) {
  // Show a selected passage immediately, even while the player is loading.
  reader.follow(seconds);
  if (local || expired()) {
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
$("choose-video").onclick = () => $("video-file").click();
$("video-file").onchange = () => {
  const file = $("video-file").files[0];
  if (!file || clip !== performanceVideo) return;
  $("video-file").value = "";
  unload();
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
    $("notice").textContent = "Couldn’t play this file. Try a video format supported by your browser.";
  };
  $("notice").textContent = "";
  $("mount").append(video);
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
list();
select();
