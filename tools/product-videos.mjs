// The manual excerpts have a separate index. A trailer never counts as instructions.
const labels = {
  trailer: ["Watch trailer", "Trailer"],
  announcement: ["Watch announcement", "Reveal"],
  demo: ["Watch product demo", "Demo"],
  preview: ["Watch release preview", "Preview"]
};

function seconds(time) {
  if (typeof time !== "string" || !/^(0|[1-9]\d{0,3}):[0-5]\d$/.test(time)) return NaN;
  const [minutes, rest] = time.split(":").map(Number);
  return minutes * 60 + rest;
}

export function indexProductVideos(releases, entries) {
  if (!Array.isArray(entries)) throw new Error("sources/videos.json must be a list");
  const index = new Map();
  for (const [i, entry] of entries.entries()) {
    function check(ok, message) {
      if (!ok) throw new Error(`sources/videos.json entry ${i + 1}: ${message}`);
    }
    check(entry && typeof entry === "object" && !Array.isArray(entry), "expected a video object");
    const { release, youtube, kind, channel, duration, at } = entry;
    for (const key of Object.keys(entry)) {
      check(["release", "youtube", "kind", "channel", "duration", "at"].includes(key), "unknown field " + key);
    }
    check(releases.has(release), "unknown release " + release);
    check(typeof youtube === "string" && /^[\w-]{11}$/.test(youtube), "expected a YouTube video ID");
    check(typeof kind === "string" && Object.hasOwn(labels, kind), "unknown kind " + kind);
    check(typeof channel === "string" && channel.trim() && channel.trim() === channel && !/[\x00-\x1f]/.test(channel), "invalid channel");
    check(seconds(duration) > 0, "use m:ss for duration");
    if (at !== undefined) check(seconds(at) > 0 && seconds(at) < seconds(duration), "start must be inside the video");
    const url = "https://www.youtube.com/watch?v=" + youtube + (at ? "&t=" + seconds(at) + "s" : "");
    if (!index.has(release)) index.set(release, []);
    const videos = index.get(release);
    check(!videos.some(video => video.youtube === youtube), "duplicate video for " + release);
    const [label, cardLabel] = labels[kind];
    videos.push({ youtube, url, label, cardLabel, channel, duration, at });
  }
  return index;
}
