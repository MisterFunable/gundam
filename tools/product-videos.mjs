// The manual excerpts have a separate index. A trailer never counts as instructions.
const labels = {
  trailer: ["Watch trailer", "Trailer"],
  announcement: ["Watch announcement", "Reveal"],
  demo: ["Watch product demo", "Demo"],
  event: ["Watch event footage", "Event"],
  unboxing: ["Watch unboxing", "Unboxing"],
  "hands-on": ["Watch hands-on video", "Hands-on"],
  "photo-preview": ["Watch photo preview", "Preview"],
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
    const { release, youtube, bilibili, kind, channel, duration, at } = entry;
    for (const key of Object.keys(entry)) {
      check(["release", "youtube", "bilibili", "kind", "channel", "duration", "at"].includes(key), "unknown field " + key);
    }
    check(releases.has(release), "unknown release " + release);
    check(Object.hasOwn(entry, "youtube") !== Object.hasOwn(entry, "bilibili"), "provide exactly one video ID");
    const isBili = Object.hasOwn(entry, "bilibili");
    if (isBili) check(typeof bilibili === "string" && /^BV[a-zA-Z0-9]{10}$/.test(bilibili), "expected a Bilibili BV ID");
    else check(typeof youtube === "string" && /^[\w-]{11}$/.test(youtube), "expected a YouTube video ID");
    check(typeof kind === "string" && Object.hasOwn(labels, kind), "unknown kind " + kind);
    check(typeof channel === "string" && channel.trim() && channel.trim() === channel && !/[\x00-\x1f]/.test(channel), "invalid channel");
    check(seconds(duration) > 0, "use m:ss for duration");
    if (at !== undefined) check(seconds(at) > 0 && seconds(at) < seconds(duration), "start must be inside the video");
    const url = isBili
      ? "https://www.bilibili.com/video/" + bilibili + "/" + (at ? "?t=" + seconds(at) : "")
      : "https://www.youtube.com/watch?v=" + youtube + (at ? "&t=" + seconds(at) + "s" : "");
    if (!index.has(release)) index.set(release, []);
    const videos = index.get(release);
    check(!videos.some(video => video.youtube === youtube && video.bilibili === bilibili), "duplicate video for " + release);
    const [label, cardLabel] = labels[kind];
    videos.push({ youtube, bilibili, url, label, cardLabel, channel, duration, at });
  }
  return index;
}

// Launch articles stay out of the video filter, even when a publisher embeds a clip.
const publications = new Map([
  ["www.atpress.ne.jp", ["@Press", "Japanese"]],
  ["tw.gundam-official.com", ["Gundam Official", "Traditional Chinese"]],
  ["gundam-official.com", ["Gundam Official", "Japanese"]],
  ["hobby.dengeki.com", ["Dengeki Hobby", "Japanese"]],
  ["figsoku.net", ["fig速", "Japanese"]]
]);

export function indexAnnouncements(releases, entries) {
  if (!Array.isArray(entries)) throw new Error("sources/announcements.json must be a list");
  const index = new Map();
  for (const [i, entry] of entries.entries()) {
    const error = message => { throw new Error(`sources/announcements.json entry ${i + 1}: ${message}`); };
    const { release, url, issuer, featured } = entry || {};
    if (!releases.has(release)) error("unknown release " + release);
    if (Object.keys(entry).some(key => !["release", "url", "issuer", "featured"].includes(key))) error("unknown field");
    if (typeof url !== "string" || !URL.canParse(url)) error("expected an article URL");
    if (featured !== undefined && typeof featured !== "boolean") error("expected a boolean for featured");
    const link = new URL(url);
    const publication = publications.get(link.host);
    if (!publication || link.protocol !== "https:" || link.username || link.password || link.pathname === "/") {
      error("expected an HTTPS article from a known publisher");
    }
    const [publisher, language] = publication;
    // The syndication service hosts releases from many companies.
    if (link.host === "www.atpress.ne.jp") {
      if (issuer !== "Bandai" || !/^\/news\/\d+$/.test(link.pathname)) error("expected a Bandai press release");
    } else if (issuer !== undefined) error("issuer is only used for syndicated press releases");
    if (!index.has(release)) index.set(release, []);
    const articles = index.get(release);
    if (articles.some(article => article.url === link.href)) error("duplicate announcement for " + release);
    if (featured && articles.some(article => article.featured)) error("multiple featured announcements for " + release);
    articles.push({ url: link.href, publisher, language, issuer, featured });
  }
  return index;
}

export function releaseMedia(videos = [], articles = []) {
  return [...articles.filter(a => a.featured), ...videos, ...articles.filter(a => !a.featured)];
}
