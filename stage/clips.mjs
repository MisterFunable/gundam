// The first 31 Greed Island clips follow the original Bilibili part numbers.
// Append new clips to keep old links stable. Durations and CC labels refer to YouTube.
export const collection = "https://www.bilibili.com/video/BV15WAZeWEDs/";
const channel = "HUNTER×HUNTER THE STAGE";
function playlist(rows, collectionSize = 0) {
  return rows.map(([category, title, japanese, youtube, seconds, captions, credit, alternative], index) => ({
    part: index + 1, category, title, japanese, youtube, seconds, captions,
    credit: credit || channel,
    bilibili: index < collectionSize ? collection + "?p=" + (index + 1) :
      alternative ? "https://www.bilibili.com/video/" + alternative + "/" : null,
    url: "https://www.youtube.com/watch?v=" + youtube
  }));
}

export const hunterExam = playlist([
  ["Trailer", "Show trailer", "公演CM", "2kRLfBXpMlA", 30, ""],
  ["Press", "Open dress rehearsal", "公開ゲネプロ · 旅立ちの日", "uWJGRX6G35o", 197, "ja,en", "Enterstage"],
  ["Press", "The Hunter Exam", "ハンター試験に挑む", "GzU_m8Qhz8M", 178, "ja", "Cinema Today"],
  ["Press", "The Zoldyck family", "ハンター試験＆ゾルディック家編", "dwKbi_kfzpI", 178, "ja", "The Television"],
  ["Cast", "Gon", "ゴン役 · 大友至恩", "tol9r9EK-q4", 62, "ja"],
  ["Cast", "Killua", "キルア役 · 阿久津仁愛", "VFNJu2suUQ0", 80, "ja"],
  ["Cast", "Kurapika", "クラピカ役 · 小越勇輝", "fRrGTbiDUNk", 62, "ja"],
  ["Cast", "Leorio", "レオリオ役 · 近藤頌利", "fp7zb9ZrYEI", 51, "ja,en"],
  ["Cast", "Silva", "シルバ役 · 北村圭吾", "7MFY835F4dQ", 58, "ja,en"],
  ["Cast", "Zeno", "ゼノ役 · 椎名鯛造", "3ZnMww5MFtQ", 71, "ja,en"],
  ["Cast", "Milluki", "ミルキ役 · 皇希", "hdH-59s5-KA", 74, "ja"],
  ["Cast", "Gotoh", "ゴトー役 · 田鶴翔吾", "M_lOViOVI5A", 58, "ja,en"],
  ["Cast", "Hanzo", "ハンゾー役 · 川﨑優作", "JHtLYib3tNQ", 52, "ja"],
  ["Cast", "Netero", "ネテロ役 · 大高洋夫", "t2XhPVvqJA4", 51, "ja,en"],
  ["Cast", "Illumi", "イルミ役 · 上田堪大", "I-iBIDD90S4", 66, "ja"],
  ["Cast", "Hisoka", "ヒソカ役 · 丘山晴己", "xO-7Eeq9Ca0", 84, "ja"]
]);

export const yorknew = playlist([
  ["Trailer", "Show trailer", "公演CM", "GMJxOLyvJOA", 30, "", "", "BV1Xc411q7B5"],
  ["Highlights", "Performance highlights", "ダイジェスト映像", "a7R_BBO42kg", 273, "ja"],
  ["Trailer", "Blu-ray & DVD preview", "Blu-ray＆DVD スポット映像", "oFZHSa_fI70", 60, "ja"],
  ["Press", "Open dress rehearsal", "公開ゲネプロ", "axScLL3THjg", 190, "ja", "Mini Theater News"],
  ["Press", "Press conference", "取材会ダイジェスト", "nWZfajVc9P0", 717, "ja,en", "Enterstage"],
  ["Cast", "Gon", "ゴン役 · 大友至恩", "SNih6B2xN1I", 38, "ja,en"],
  ["Cast", "Killua", "キルア役 · 阿久津仁愛", "dwoEUXpzPRY", 59, "ja"],
  ["Cast", "Kurapika", "クラピカ役 · 小越勇輝", "Mf_nckYpf90", 56, "ja"],
  ["Cast", "Leorio", "レオリオ役 · 近藤頌利", "ospsQjOvsMo", 98, "ja,en"],
  ["Cast", "Nobunaga", "ノブナガ役 · 村田 充", "oFyI5ec9G5U", 75, "ja,en"],
  ["Cast", "Feitan", "フェイタン役 · 平松來馬", "KDG_IJ7gOP8", 65, "ja"],
  ["Cast", "Machi", "マチ役 · 秋野祐香", "FHGmm97g2kE", 46, "ja"],
  ["Cast", "Phinks", "フィンクス役 · 田鶴翔吾", "kpS5XDMYKco", 45, "ja"],
  ["Cast", "Shalnark", "シャルナーク役 · 織部典成", "uUgmvAB_E5E", 55, "ja,en"],
  ["Cast", "Shizuku", "シズク役 · 佐當友莉亜", "KjFVzoDp8tw", 89, "ja"],
  ["Cast", "Pakunoda", "パクノダ役 · 鳳翔 大", "K3tiUfICABs", 74, "ja"],
  ["Cast", "Uvogin", "ウボォーギン役 · 伊勢大貴", "DcmwhLWuq2w", 61, "ja,en"],
  ["Cast", "Silva", "シルバ役 · 北村圭吾", "NHyN0Nx-Npo", 95, "ja,en"],
  ["Cast", "Zeno", "ゼノ役 · 椎名鯛造", "LJBJTZfAHzs", 54, "ja,en"],
  ["Cast", "Melody", "センリツ役 · 岩田弘子", "XiFKQzHFRxU", 49, "ja"],
  ["Cast", "Neon", "ネオン役 · 櫻井佑音", "OrUb9N0xj2Q", 58, "ja"],
  ["Cast", "Light", "ライト役 · 和泉宗兵", "YgE8KKqt0SI", 41, "ja"],
  ["Cast", "Hisoka", "ヒソカ役 · 丘山晴己", "-4pJ_E-RG-w", 58, "ja"],
  ["Cast", "Chrollo", "クロロ役 · 太田基裕", "IStyIerz46I", 46, "ja"]
]);

export const greedIsland = playlist([
  ["Trailer", "Show trailer", "公演CM", "xE3oAiEGJEU", 30, "ja"],
  ["Cast", "Gon", "ゴン役 · 西山蓮都", "Ndl4A87qR4k", 66, "ja"],
  ["Cast", "Killua", "キルア役 · 阿久津仁愛", "Y2c3QX4X-g8", 73, "ja"],
  ["Cast", "Biscuit", "ビスケ役 · 高橋 愛", "cfKHlNTSzzo", 39, "ja"],
  ["Cast", "Nobunaga", "ノブナガ役 · 村田 充", "RnjzKm5ci3U", 132, "ja"],
  ["Cast", "Feitan", "フェイタン役 · 平松來馬", "Qoox8_EBSN8", 55, "ja"],
  ["Cast", "Machi", "マチ役 · 秋野祐香", "FrxE4E7rxQ0", 55, "ja"],
  ["Cast", "Phinks", "フィンクス役 · 田鶴翔吾", "QS0ixiCncPA", 84, "ja,en"],
  ["Cast", "Shalnark", "シャルナーク役 · 織部典成", "-ZTCWCr1yRQ", 55, "ja"],
  ["Cast", "Shizuku", "シズク役 · 清井咲希", "7cMm3bJdp1c", 80, "ja"],
  ["Cast", "Kortopi", "コルトピ役 · 椎名鯛造", "PpWj_8ptUgE", 118, "ja"],
  ["Cast", "Tsezguerra", "ツェズゲラ役 · 北村圭吾", "MUFvSySNxEU", 100, "ja,en"],
  ["Cast", "Hisoka", "ヒソカ役 · 丘山晴己", "WLrzYbCzdVI", 136, "ja"],
  ["Cast", "Genthru", "ゲンスルー役 · 坂東巳之助", "f3VyyaWUmO4", 69, "en"],
  ["Cast", "Goreinu", "ゴレイヌ役 · 松田大輔", "yrUSQ2gHZe4", 50, "ja"],
  ["Cast", "Razor", "レイザー役 · spi", "MGs7etp4HEo", 37, "ja"],
  ["Behind the scenes", "Photo shoot · Part 1", "ビジュアル撮影メイキング ①", "ZNFwwVct8CE", 61, ""],
  ["Behind the scenes", "Photo shoot · Part 2", "ビジュアル撮影メイキング ②", "McO8cLbwsQI", 52, ""],
  ["Shorts", "The first test", "一次試験", "iulEwXOgvbc", 65, "ja"],
  ["Shorts", "Hisoka", "ヒソカ · 丘山晴己", "e1ntJ5r2Vic", 35, "ja"],
  ["Shorts", "Killua vs. Gittarackur", "キルア対ギタラクル（イルミ）", "-qbRYr8GkX0", 30, "ja"],
  ["Shorts", "Yorknew City", "ヨークシンシティ編", "HhLvlZXmSS0", 33, "ja"],
  ["Shorts", "Water divination", "水見式", "3AEPKdpyPcc", 37, "ja"],
  ["Shorts", "Heavens Arena · Gon vs. Hisoka", "天空闘技場 · ゴン対ヒソカ", "3F4K5vvV_44", 104, "ja"],
  ["Shorts", "The Phantom Troupe", "幻影旅団", "LakuguCZ82A", 58, "ja"],
  ["Shorts", "Razor on stage", "レイザー", "iwyTLF7nmUQ", 17, "ja", "Enterstage"],
  ["Press", "Open dress rehearsal", "公開ゲネプロ", "hLUM25qyfxw", 203, "ja", "Enterstage"],
  ["Press", "Opening night · Greed Island", "グリードアイランド編開幕", "WCe9p6SSIzA", 178, "ja", "Stage Natalie"],
  ["Press", "Opening day press conference", "初日会見", "ca3Gty_fX1c", 745, "ja", "Stage Natalie"],
  ["Highlights", "Performance highlights", "ダイジェスト映像", "TQjZl4AOHeQ", 245, "ja"],
  ["Shorts", "The Osaka preview", "大阪公演予告", "VqCjihSloLA", 12, ""],
  ["Trailer", "Blu-ray & DVD preview", "Blu-ray＆DVD スポット映像", "TWa3KcqS3oA", 60, "ja"]
], 31);

export const chimeraAnt = playlist([
  ["Trailer", "Part 1 trailer", "前編 · 公演PV", "lVK9K_F__6E", 58, "hy"],
  ["Characters", "Gon, Killua, Biscuit & Netero", "ゴン・キルア・ビスケ・ネテロ", "jjz9oRHLx18", 56, "en"],
  ["Characters", "Morel, Knov and the hunters", "モラウ・ノヴ・ナックル・シュート・パーム", "MiZoaX40J1Q", 66, "en"],
  ["Characters", "Komugi, Colt & Ikalgo", "コムギ・コルト・イカルゴ", "DkBMKvVTdrs", 46, "en"],
  ["Characters", "The Phantom Troupe", "幻影旅団", "aILIc50Du_M", 56, "en"],
  ["Characters", "Meruem & the Royal Guards", "メルエム・王直属護衛軍", "U57E37dQcWk", 61, "hi"],
  ["Cast", "Gon", "ゴン役 · 西山蓮都", "wYH_wgA-izQ", 38, "ja,en"],
  ["Cast", "Killua", "キルア役 · 阿久津仁愛", "3vpYgmR1Bmg", 44, "ja,en"],
  ["Cast", "Morel", "モラウ役 · 郷本直也", "EMSdghA8HGU", 81, "ja,en"],
  ["Cast", "Knov", "ノヴ役 · 入江甚儀", "M5zT3YtXwjg", 87, "ja,en"],
  ["Cast", "Knuckle", "ナックル役 · 百名ヒロキ", "V2c75_9gBLc", 47, "ja,en"],
  ["Cast", "Shoot", "シュート役 · 細貝圭", "qrfFuUR_4Z8", 58, "ja,en"],
  ["Cast", "Palm", "パーム役 · 菜々香", "eVuDWpjOH-o", 58, "ja,en"],
  ["Cast", "Biscuit", "ビスケ役 · 高橋愛", "0gcm_cFC5hc", 46, "ja,en"],
  ["Cast", "Netero", "ネテロ役 · 大高洋夫", "zMBW3cl5dUE", 30, "ja,en"],
  ["Cast", "Komugi", "コムギ役 · 坂本宝愛", "TnR2U4rFcHk", 42, "ja,en"],
  ["Cast", "Feitan", "フェイタン役 · 平松來馬", "QcJXrdgL3Yc", 43, "ja,en"],
  ["Cast", "Phinks", "フィンクス役 · 田鶴翔吾", "fyrUicCs7jw", 71, "ja,en"],
  ["Cast", "Shalnark", "シャルナーク役 · 織部典成", "LzwziRVIi-8", 58, "ja,en"],
  ["Cast", "Shizuku", "シズク役 · 清井咲希", "Gyr3lW6vQ0w", 54, "ja,en"],
  ["Cast", "Neferpitou", "ネフェルピトー役 · 若月佑美", "sv498eQ6ffE", 60, "ja,en"],
  ["Cast", "Shaiapouf", "シャウアプフ役 · 真田理希", "2PrPn9qP3yI", 52, "ja,en"],
  ["Cast", "Menthuthuyoupi", "モントゥトゥユピー役 · 内田朝陽", "_mz-RA21f1U", 64, "ja,en"],
  ["Cast", "Colt", "コルト役 · 橋本祥平", "V0hUZLV2Wvs", 65, "ja,en"],
  ["Cast", "Ikalgo", "イカルゴ役 · 片桐 仁", "vQkrwkIeFpw", 84, "ja,en"],
  ["Cast", "Meruem", "メルエム役 · 佐藤流司", "ddSkpQ0G9Mo", 93, "ja,en"],
  ["Cast", "Keigo Kitamura", "北村圭吾", "a1GI98gdnaY", 46, "ja,en"],
  ["Cast", "Taizo Shiina", "椎名鯛造", "45lEXhT6Ldg", 50, "ja,en"]
]);
