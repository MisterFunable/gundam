// Collector links are supplemental. They never decide if an edition has a full manual.
import { readFileSync } from "node:fs";

export function indexSources(releases, rows = JSON.parse(readFileSync(new URL("../sources/manuals.json", import.meta.url), "utf8"))) {
  if (!Array.isArray(rows)) throw new Error("sources/manuals.json must contain a list");
  const index = new Map();
  const seen = new Set();
  for (const [i, row] of rows.entries()) {
    function check(ok, message) {
      if (!ok) throw new Error(`sources/manuals.json entry ${i + 1}: ${message}`);
    }
    check(row && typeof row === "object" && !Array.isArray(row), "expected a source object");
    const { release, url, credit, label, at, photo } = row;
    check(releases.has(release), "unknown release slug " + release);
    for (const field of Object.keys(row)) {
      check(["release", "url", "credit", "label", "at", "photo"].includes(field), "unknown field " + field);
    }
    for (const [key, value] of Object.entries({ credit, label })) {
      check(typeof value === "string" && value.trim() && value === value.trim() && !/[\x00-\x1f]/.test(value), "invalid " + key);
    }
    function publicLink(value) {
      check(typeof value === "string" && /^https:\/\/[^\s\\\x00-\x1f]+$/.test(value) && URL.canParse(value), "use a valid HTTPS URL");
      const link = new URL(value);
      check(!link.username && !link.password, "use a public HTTPS link");
      return link;
    }
    const link = publicLink(url);
    const image = photo === undefined ? undefined : publicLink(photo).href;
    check(!image || image !== link.href, "use the original post for url and the image for photo");
    const youtubeHost = /(^|\.)youtube\.com$/.test(link.hostname) || link.hostname === "youtu.be";
    const youtube = /^(www\.)?youtube\.com$/.test(link.hostname) && link.pathname === "/watch";
    const biliVideo = /(^|\.)bilibili\.com$/.test(link.hostname) && link.pathname.startsWith("/video/");
    const bilibili = biliVideo && /^(www\.)?bilibili\.com$/.test(link.hostname) && /^\/video\/BV[0-9A-Za-z]{10}\/?$/.test(link.pathname);
    if (youtubeHost || biliVideo || at !== undefined) {
      check(!image, "use separate entries for videos and photos");
      check(youtube || bilibili, "use a YouTube watch or Bilibili video URL for timestamps");
      check(typeof at === "string" && /^(0|[1-9]\d{0,3}):[0-5]\d$/.test(at), "use m:ss for at");
      check(!link.hash && !link.port, "use a clean video link");
      if (youtube) check(/^\?v=[\w-]{11}$/.test(link.search), "use only ?v=VIDEO_ID");
      if (bilibili) check(!link.search || /^\?p=[1-9]\d*$/.test(link.search), "only the Bilibili part number is optional");
      const [minutes, seconds] = at.split(":").map(Number);
      link.hostname = youtube ? "www.youtube.com" : "www.bilibili.com";
      if (bilibili && !link.pathname.endsWith("/")) link.pathname += "/";
      link.searchParams.set("t", String(60 * minutes + seconds) + (youtube ? "s" : ""));
    }
    const key = release + " " + (image || link.href);
    check(!seen.has(key), "duplicate link for " + release);
    seen.add(key);
    if (!index.has(release)) index.set(release, []);
    index.get(release).push({ url: link.href, label, credit, at, photo: image });
  }
  return index;
}
