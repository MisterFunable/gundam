import { clips } from "./clips.mjs";
import { setupReader } from "./reader.mjs";

const $ = id => document.getElementById(id);
const playlist = $("playlist");
const screen = $("screen");
const reader = setupReader(seek, connect);
let clip, frame, player, ticker, pendingSeek;
const pad = n => String(n).padStart(2, "0");
const hash = entry => "#clip-" + entry.part;
const runtime = seconds => Math.floor(seconds / 60) + ":" + pad(seconds % 60);
const title = entry => entry.category === "Cast" ? "Meet the cast · " + entry.title : entry.title;
const normalize = s => s.normalize("NFKC").toLowerCase().replaceAll(" ", "");

// The performance is a temporary Jump broadcast, separate from the clip collection.
const broadcast = $("performance");
function checkBroadcast() {
  const remaining = Date.parse(broadcast.querySelector("time").dateTime) - Date.now();
  broadcast.hidden = !(remaining > 0);
  if (remaining > 0) setTimeout(checkBroadcast, Math.min(remaining, 3600000));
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
  const entry = clips.find(item => hash(item) === location.hash) || clips[0];
  const changed = !!clip;
  if (entry === clip) return;
  unload();
  reader.clear();
  clip = entry;
  $("ticket").textContent = "CLIP " + pad(clip.part);
  const short = clip.category === "Shorts";
  screen.querySelector(".spotlight i").textContent = short ? "Stage" : "Greed";
  screen.querySelector(".spotlight span").textContent = short ? "Shorts" : "Island";
  screen.querySelector(".runtime").textContent = runtime(clip.seconds);
  $("type").textContent = clip.category;
  $("current-title").textContent = title(clip);
  $("ja").textContent = clip.japanese;
  $("youtube").href = clip.url;
  $("bilibili").href = clip.bilibili;
  $("notice").textContent = "";
  document.querySelector(".credit").textContent = "YouTube · " + clip.credit;
  const index = clips.indexOf(clip);
  $("previous").href = hash(clips.at(index - 1));
  $("next").href = hash(clips[(index + 1) % clips.length]);
  const languages = {ja: "Japanese", en: "English", "ja,en": "Japanese + English"};
  $("cc").textContent = clip.captions ? languages[clip.captions] + " · Auto CC" : "No listed CC";
  $("advice").textContent = !clip.captions ? "YouTube lists no captions for this clip." :
    clip.captions.includes("en") ? "Use YouTube’s CC menu to select English. Automatic captions can mishear names." :
    "For English on YouTube, open Settings → Subtitles/CC → Auto-translate → English, where available.";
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
  if (changed) screen.scrollIntoView({block:"nearest"});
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
  $("mount").replaceChildren();
  $("poster").hidden = false;
  player = frame = pendingSeek = null;
}

// Only attach the IFrame API if the visitor uses a local subtitle file.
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
      onError() { $("notice").textContent = "Player unavailable. Try the YouTube or Bilibili link."; }
    }});
  }).catch(() => {
    api = null;
    if (target === frame) $("notice").textContent = "Subtitle sync could not connect. You can still read the file below.";
  });
}

function load() {
  if (frame) return;
  const url = new URL("https://www.youtube-nocookie.com/embed/" + clip.youtube);
  url.search = new URLSearchParams({ playsinline: 1, enablejsapi: 1, origin: location.origin,
    cc_lang_pref: clip.captions.includes("en") ? "en" : "ja", cc_load_policy: 1 });
  frame = document.createElement("iframe");
  frame.src = url;
  frame.title = title(clip) + " on YouTube";
  frame.allowFullscreen = true;
  $("mount").append(frame);
  $("poster").hidden = true;
  frame.focus({preventScroll:true});
  connect();
}

function seek(seconds) {
  load();
  if (player?.seekTo) {
    player.seekTo(seconds, true);
    pendingSeek = null;
  } else pendingSeek = seconds;
  screen.scrollIntoView({block:"nearest"});
}
$("load").onclick = load;
window.addEventListener("hashchange", select);
window.addEventListener("pagehide", unload);
$("guide").hidden = false;
list();
select();
