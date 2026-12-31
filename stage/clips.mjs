// Keep Bilibili part numbers stable for direct links. Durations and automatic
// caption languages refer to the matching YouTube uploads, checked Dec 2026.
export const collection = "https://www.bilibili.com/video/BV15WAZeWEDs/";
export const clips = [
  [1, "Trailer", "Show trailer", "公演CM", "xE3oAiEGJEU", 30, "ja"],
  [2, "Cast", "Gon", "ゴン役 · 西山蓮都", "Ndl4A87qR4k", 66, "ja"],
  [3, "Cast", "Killua", "キルア役 · 阿久津仁愛", "Y2c3QX4X-g8", 73, "ja"],
  [4, "Cast", "Biscuit", "ビスケ役 · 高橋 愛", "cfKHlNTSzzo", 39, "ja"],
  [5, "Cast", "Nobunaga", "ノブナガ役 · 村田 充", "RnjzKm5ci3U", 132, "ja"],
  [6, "Cast", "Feitan", "フェイタン役 · 平松來馬", "Qoox8_EBSN8", 55, "ja"],
  [7, "Cast", "Machi", "マチ役 · 秋野祐香", "FrxE4E7rxQ0", 55, "ja"],
  [8, "Cast", "Phinks", "フィンクス役 · 田鶴翔吾", "QS0ixiCncPA", 84, "ja,en"],
  [9, "Cast", "Shalnark", "シャルナーク役 · 織部典成", "-ZTCWCr1yRQ", 55, "ja"],
  [10, "Cast", "Shizuku", "シズク役 · 清井咲希", "7cMm3bJdp1c", 80, "ja"],
  [11, "Cast", "Kortopi", "コルトピ役 · 椎名鯛造", "PpWj_8ptUgE", 118, "ja"],
  [12, "Cast", "Tsezguerra", "ツェズゲラ役 · 北村圭吾", "MUFvSySNxEU", 100, "ja,en"],
  [13, "Cast", "Hisoka", "ヒソカ役 · 丘山晴己", "WLrzYbCzdVI", 136, "ja"],
  [14, "Cast", "Genthru", "ゲンスルー役 · 坂東巳之助", "f3VyyaWUmO4", 69, "en"],
  [15, "Cast", "Goreinu", "ゴレイヌ役 · 松田大輔", "yrUSQ2gHZe4", 50, "ja"],
  [16, "Cast", "Razor", "レイザー役 · spi", "MGs7etp4HEo", 37, "ja"],
  [17, "Behind the scenes", "Photo shoot · Part 1", "ビジュアル撮影メイキング ①", "ZNFwwVct8CE", 61, ""],
  [18, "Behind the scenes", "Photo shoot · Part 2", "ビジュアル撮影メイキング ②", "McO8cLbwsQI", 52, ""],
  [19, "Shorts", "The first test", "一次試験", "iulEwXOgvbc", 65, "ja"],
  [20, "Shorts", "Hisoka", "ヒソカ · 丘山晴己", "e1ntJ5r2Vic", 35, "ja"],
  [21, "Shorts", "Killua vs. Gittarackur", "キルア対ギタラクル（イルミ）", "-qbRYr8GkX0", 30, "ja"],
  [22, "Shorts", "Yorknew City", "ヨークシンシティ編", "HhLvlZXmSS0", 33, "ja"],
  [23, "Shorts", "Water divination", "水見式", "3AEPKdpyPcc", 37, "ja"],
  [24, "Shorts", "Heavens Arena · Gon vs. Hisoka", "天空闘技場 · ゴン対ヒソカ", "3F4K5vvV_44", 104, "ja"],
  [25, "Shorts", "The Phantom Troupe", "幻影旅団", "LakuguCZ82A", 58, "ja"],
  [26, "Shorts", "Razor on stage", "レイザー", "iwyTLF7nmUQ", 17, "ja"],
  [27, "Press", "Open dress rehearsal", "公開ゲネプロ", "hLUM25qyfxw", 203, "ja"],
  [28, "Press", "Opening night · Greed Island", "グリードアイランド編開幕", "WCe9p6SSIzA", 178, "ja"],
  [29, "Press", "Opening day press conference", "初日会見", "ca3Gty_fX1c", 745, "ja"],
  [30, "Highlights", "Performance highlights", "ダイジェスト映像", "TQjZl4AOHeQ", 245, "ja"],
  [31, "Shorts", "The Osaka preview", "大阪公演予告", "VqCjihSloLA", 12, ""]
].map(([part, category, title, japanese, youtube, seconds, captions]) => ({
  part, category, title, japanese, youtube, seconds, captions,
  credit: [26, 27].includes(part) ? "Enterstage" : [28, 29].includes(part) ? "Stage Natalie" : "HUNTER×HUNTER THE STAGE",
  bilibili: collection + "?p=" + part,
  url: "https://www.youtube.com/watch?v=" + youtube
}));
