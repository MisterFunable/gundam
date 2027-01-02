import { hunterExam, yorknew, greedIsland, chimeraAnt, collection } from "./clips.mjs";

const site = "https://hunter-stage.jp/";
const discs = "https://www.marv.jp/titles/st/";
const bilibili = "https://www.bilibili.com/video/";
const hunterExamSource = bilibili + "BV1pu411g7ej/";
const yorknewSource = bilibili + "BV1JpBjY2Eey/";
const originalCast = bilibili + "BV1rW411K7fT/";

// Bilibili entries link out to fan uploads. Their labels describe what the
// uploader lists, not selectable subtitle tracks or verified time matches.
export const productions = [
  {
    id: "stage-1", label: "Stage 1", year: "2023", title: "Hunter Exam", japanese: "ハンター試験・ゾルディック家編",
    dates: "Tokyo · May 12–28, 2023", site: site + "2023/", clips: hunterExam,
    bundled: true, seconds: 10385, captionSource: hunterExamSource, captionCredit: "uploaded by 桑榆miu",
    castRemarks: 10138200,
    full: [
      ["Blu-ray & DVD", site + "2023/news/0512a/"],
      ["Bilibili · Chinese subs", hunterExamSource]
    ]
  },
  {
    id: "stage-2", label: "Stage 2", year: "2024", title: "Yorknew City", japanese: "ヨークシンシティ編",
    dates: "Tokyo & Osaka · Mar 16 – Apr 14, 2024", site: site + "2024/", clips: yorknew,
    bundled: true, seconds: 12475, captionSource: yorknewSource, captionCredit: "translated by 鹿露雨",
    // Exact cut in the two-part caption source, in milliseconds.
    splitAt: 5403200,
    castRemarks: 12076900,
    full: [
      ["U-NEXT", "https://www.video.unext.jp/title/SID0185086"],
      ["d Anime Store", "https://animestore.docomo.ne.jp/animestore/ci_pc?workId=28206"],
      ["Blu-ray & DVD", site + "2024/blu-ray/"],
      ["Bilibili · Chinese subs, 2 parts", yorknewSource]
    ]
  },
  {
    id: "stage-3", label: "Stage 3", year: "2025", title: "Greed Island", japanese: "グリードアイランド編",
    dates: "Tokyo & Osaka · May 17 – Jun 15, 2025", site: site + "2025/", clips: greedIsland,
    collection, bundled: true, seconds: 11896,
    full: [
      ["U-NEXT", "https://www.video.unext.jp/title/SID0320433"],
      ["d Anime Store", "https://animestore.docomo.ne.jp/animestore/ci_pc?workId=29309"],
      ["Blu-ray & DVD", site + "2025/blu-ray/"],
      ["Bilibili · unsubtitled", bilibili + "BV1AZ576tEFP/"]
    ]
  },
  {
    id: "stage-4", label: "Stage 4", year: "2027", title: "Chimera Ant", japanese: "キメラアント編",
    dates: "Tokyo & Kyoto · 2027", site, clips: chimeraAnt,
    schedule: [
      ["Part 1 · Jan 23 – Feb 21", site + "schedule-tickets/"],
      ["Part 2 · July & August", site],
      ["Cast interview", site + "interview/"]
    ]
  },
  {
    id: "musical-2000", label: "The Musical", year: "2000", title: "The Musical", japanese: "ミュージカル「ハンター×ハンター」",
    dates: "Tokyo · Dec 26, 2000 – Jan 4, 2001", site: discs + "770/",
    full: [
      ["2 Stage Pack · Disc 1", discs + "772/"],
      ["Bilibili · Chinese subs", bilibili + "BV1xxokYLEqP/"],
      ["Bilibili · Parts 7–8", originalCast + "?p=7"]
    ]
  },
  {
    id: "musical-2002", label: "Zoldyck", year: "2002", title: "The Nightmare of Zoldyck", japanese: "ミュージカル「ハンター×ハンター」ザ・ナイトメア・オブ・ゾルディック",
    dates: "Original anime cast · 2002", site: discs + "772/",
    full: [
      ["2 Stage Pack · Disc 2", discs + "772/"],
      ["Bilibili · Chinese subs", bilibili + "BV18w4m1X7xR/"],
      ["Bilibili · Parts 1–2", originalCast + "?p=1"]
    ]
  },
  {
    id: "real-stage-2004", label: "Spider’s Memory", year: "2004", title: "Spider’s Memory", japanese: "リアルステージ「HUNTER×HUNTER」蜘蛛の記憶",
    dates: "Tokyo · August 2004", site: discs + "776/",
    full: [
      ["DVD", discs + "776/"],
      ["Bilibili · Chinese subs, Parts 3–6", originalCast + "?p=3"]
    ]
  }
];

// The cast speeches were checked against the audio. Store their first cue
// on the full show's clock in milliseconds, just like the split point.
export function castRemarksTime(show, part) {
  const { castRemarks, splitAt } = show;
  if (castRemarks == null || (part === 1 && castRemarks >= splitAt)) return null;
  if (part === 2) return castRemarks >= splitAt ? castRemarks - splitAt : null;
  return castRemarks;
}

// Bilibili seeks in whole seconds on the clock of the individual video.
export function captionLink(show, startMs, part) {
  if (!show.captionSource) return null;
  const url = new URL(show.captionSource);
  const page = show.splitAt ? part || (startMs >= show.splitAt ? 2 : 1) : undefined;
  if (page) url.searchParams.set("p", page);
  const offset = !part && page === 2 ? show.splitAt : 0;
  const seconds = Math.floor((startMs - offset) / 1000);
  url.searchParams.set("t", seconds);
  return { href: url.href, page, seconds };
}

export const featured = productions.find(show => show.id === "stage-3");

// The Stage 3 routes predate the series guide and are already shared.
export function route(show, clip, part) {
  if (show === featured) return clip ? "#clip-" + clip.part : "#full-performance";
  if (!show.clips) return "#" + show.id;
  if (!clip) return "#" + show.id + "-full" + (part ? "-part-" + part : "");
  return "#" + show.id + (clip.part === 1 ? "" : "-clip-" + clip.part);
}

export function resolve(hash) {
  if (!hash || hash === "#") return { show: featured };
  for (const show of productions) {
    if (show.full && route(show) === hash) return { show };
    if (show.splitAt) {
      for (const part of [1, 2]) {
        if (route(show, undefined, part) === hash) return { show, part };
      }
    }
    if (hash === "#" + show.id) return { show, clip: show.clips?.[0] };
    const clip = show.clips?.find(item => route(show, item) === hash);
    if (clip) return { show, clip };
  }
  return { show: featured, clip: featured.clips[0] };
}
