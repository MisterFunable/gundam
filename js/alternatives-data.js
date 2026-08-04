window.ALT_CATEGORIES = [
  { key: "All", label: "All" },
  { key: "Stand", label: "Stands" },
  { key: "Weapon", label: "Weapons & Effects" },
  { key: "Backpack", label: "Backpacks" },
  { key: "Part", label: "Replacement Parts" },
  { key: "LED", label: "LED / Lighting" },
  { key: "Display", label: "Display Cases" },
  { key: "Tool", label: "Tools & Paint" }
];

/**
 * Alternative schema:
 *   name           string   — required, unique
 *   category       string   — must match a key in ALT_CATEGORIES
 *   price          string   — free-form ("$7", "$25–35", "varies")
 *   vendor         string   — display label ("AliExpress", "Amazon")
 *   url            string   — primary shop link
 *   image          string   — cover thumbnail (relative or absolute)
 *   gallery        string[] — additional images shown in the detail modal
 *   fits           string[] — short compatibility chips
 *   compatibleWith string[] — exact manual names from MANUALS[] to link back to
 *   notes          string   — one-line summary shown on the card
 *   description    string   — long-form details shown only in the detail modal
 *   assembly       string   — "Required" | "None" | "Optional"
 *   status         string   — "Owned" | "Community-tested" | "Unverified"
 *   sourceUrl      string   — optional proof link (review, blog, video)
 *   sourceLabel    string   — label for the proof link
 */
window.ALTERNATIVES = [
  {
    name: "Standard Support Base",
    category: "Stand",
    price: "~$7",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005009089420388.html",
    image: "assets/images/alternatives/base-standard-01.jpg",
    gallery: [
      "assets/images/alternatives/base-standard-01.jpg",
      "assets/images/alternatives/base-standard-02.png",
      "assets/images/alternatives/base-standard-03.png"
    ],
    fits: ["MG", "1/100"],
    compatibleWith: [],
    notes: "Cleaner alternative to the ugly stock MG bases.",
    description: "A budget display base that looks presentable next to a Metal Build. Multiple models available in the same listing.",
    assembly: "None",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Metal Build Support Base",
    category: "Stand",
    price: "~$10",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005009089358281.html",
    image: "assets/images/alternatives/base-mb-01.png",
    gallery: [
      "assets/images/alternatives/base-mb-01.png",
      "assets/images/alternatives/base-mb-02.png"
    ],
    fits: ["Metal Build"],
    compatibleWith: [],
    notes: "Purpose-built styling to match Metal Build figures. Recommended pick.",
    description: "Same seller as the Standard Support, but styled for Metal Build. If consistency matters more than a few dollars, this is the safer choice — same seller so quality should be comparable.",
    assembly: "None",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Chuxia Spear Battleaxe (Red Dragonics wings)",
    category: "Weapon",
    price: "~$25",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/item/1005008761835578.html",
    image: "assets/images/alternatives/chuxia-01.jpg",
    gallery: [
      "assets/images/alternatives/chuxia-01.jpg",
      "assets/images/alternatives/chuxia-02.jpg",
      "assets/images/alternatives/chuxia-03.jpg"
    ],
    fits: ["Metal Build Astray"],
    compatibleWith: ["Gundam Astray Red Dragonics"],
    notes: "Recreates the Astray Red Dragonics wing set for a fraction of the price.",
    description: "Comes as a spear/battleaxe set that doubles as the Dragonics wings. Owned and tested — works out of the box, though the connections may need a shim to tighten up. No assembly required.",
    assembly: "None",
    status: "Owned",
    sourceUrl: "https://www.youtube.com/watch?v=EDVqE5D3I8Y",
    sourceLabel: "YouTube: my hands-on video"
  },
  {
    name: "Hyper Mega Launcher (Hi-Nu style, with LEDs)",
    category: "Weapon",
    price: "~$30",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005009440815958.html",
    image: "assets/images/alternatives/hyper-mega-01.jpg",
    gallery: [
      "assets/images/alternatives/hyper-mega-01.jpg",
      "assets/images/alternatives/hyper-mega-02.jpg",
      "assets/images/alternatives/hyper-mega-03.jpg"
    ],
    fits: ["Metal Build Hi-Nu"],
    compatibleWith: ["Hi-ν Gundam", "Hyper Mega Bazooka Launcher Option Set (Hi-ν Gundam)"],
    notes: "About 1/5 the price of the official Metal Build Hyper Mega Bazooka Launcher. Includes lighting.",
    description: "Third-party recreation of the Hi-Nu Hyper Mega Bazooka Launcher option set. Ships with LED lighting built in — not something the official Metal Build option set includes. A v2 exists but the differences are unclear.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "SENGOKU RED Astray Expansion Set (HIRM MG 1/100)",
    category: "Backpack",
    price: "~$30",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005007713956526.html",
    image: "assets/images/alternatives/sengoku-01.jpg",
    gallery: [
      "assets/images/alternatives/sengoku-01.jpg",
      "assets/images/alternatives/sengoku-02.png",
      "assets/images/alternatives/sengoku-03.jpg"
    ],
    fits: ["HIRM MG 1/100 Astray"],
    compatibleWith: [],
    notes: "Head piece + expansion set. Metal Build compatibility unverified.",
    description: "Sold for the HIRM MG 1/100 line, not explicitly for Metal Build — buy at your own risk. Four swords in assorted colors are available separately for around $10. If anyone has tested this on a Metal Build Astray, the community would love a report.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "DL Model Decal — Shadow Cloak Type II (DL80005A/B)",
    category: "Backpack",
    price: "~$30",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005007309392599.html",
    image: "assets/images/alternatives/shadow-cloak-01.jpg",
    gallery: [
      "assets/images/alternatives/shadow-cloak-01.jpg",
      "assets/images/alternatives/shadow-cloak-02.jpg",
      "assets/images/alternatives/shadow-cloak-03.jpg",
      "assets/images/alternatives/shadow-cloak-04.jpg",
      "assets/images/alternatives/shadow-cloak-05.jpg"
    ],
    fits: ["HIRM MB Astray Frame"],
    compatibleWith: ["Gundam Astray Blue Frame Full Weapon Equipped (Project Astray)", "Gundam Astray Gold Frame (Alternative Strike Ver.)"],
    notes: "Listing explicitly mentions MB. Two color options. High-confidence MB compatibility.",
    description: "The listing description explicitly calls out MB compatibility, so this is one of the more confident buys on the list. Buying the complete pack tends to be cheaper than sourcing the pieces individually.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Sword & Launcher Pack — Eclipse Strike Astray (DD108)",
    category: "Weapon",
    price: "~$40",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005006482584160.html",
    image: "assets/images/alternatives/sword-launcher-01.jpg",
    gallery: [
      "assets/images/alternatives/sword-launcher-01.jpg",
      "assets/images/alternatives/sword-launcher-02.jpg",
      "assets/images/alternatives/sword-launcher-03.jpg"
    ],
    fits: ["MG MB 1/100 Eclipse Strike", "Buster Blitz Astray"],
    compatibleWith: [],
    notes: "~$40 vs $200 for the Metal Build equivalent. Requires DIY tolerance.",
    description: "For a fifth the price of the official Metal Build set, this brings similar silhouette and coverage. Official quality is objectively better, but at this delta, some fit adjustment and cleanup is a reasonable trade.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Ragnarok Armed Forces Fighter (Astray Flight-style backpack)",
    category: "Backpack",
    price: "~$35",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005008501048944.html",
    image: "assets/images/alternatives/ragnarok-01.png",
    gallery: [
      "assets/images/alternatives/ragnarok-01.png",
      "assets/images/alternatives/ragnarok-02.png",
      "assets/images/alternatives/ragnarok-03.jpg"
    ],
    fits: ["Astray Flight-style"],
    compatibleWith: [],
    notes: "Looks like the Astray Flight backpack.",
    description: "Silhouette matches the Astray Flight backpack line. Compatibility with Metal Build Astrays is a visual guess — no confirmed reports yet.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Eclipse Backpack Parts (MG 1/100 Astray Frame / Strike Freedom / Buster)",
    category: "Backpack",
    price: "~$25",
    vendor: "AliExpress",
    url: "https://es.aliexpress.com/item/1005007593715525.html",
    image: "assets/images/alternatives/eclipse-backpack-01.jpg",
    gallery: [
      "assets/images/alternatives/eclipse-backpack-01.jpg",
      "assets/images/alternatives/eclipse-backpack-02.jpg"
    ],
    fits: ["Metal Build Strike", "Metal Build Astray"],
    compatibleWith: ["Strike Gundam (Heliopolis Rollout Ver.)", "Gundam Astray Blue Frame Full Weapon Equipped (Project Astray)"],
    notes: "Estimated ~99% Metal Build compatibility. Connectors look identical.",
    description: "Visually near-identical to the Metal Build Strike, so compatibility is high-confidence. Connectors also appear to fit Metal Build Astrays, which makes this a flexible option across two lines.",
    assembly: "Required",
    status: "Unverified",
    sourceUrl: "",
    sourceLabel: ""
  }
];

window.MANUAL_ALT_LINKS = {
  "Gundam Astray Red Dragonics": ["Chuxia Spear Battleaxe (Red Dragonics wings)", "Metal Build Support Base"],
  "Hi-ν Gundam": ["Hyper Mega Launcher (Hi-Nu style, with LEDs)", "Metal Build Support Base"],
  "Hyper Mega Bazooka Launcher Option Set (Hi-ν Gundam)": ["Hyper Mega Launcher (Hi-Nu style, with LEDs)"],
  "Strike Gundam (Heliopolis Rollout Ver.)": ["Eclipse Backpack Parts (MG 1/100 Astray Frame / Strike Freedom / Buster)", "Metal Build Support Base"],
  "Gundam Astray Blue Frame Full Weapon Equipped (Project Astray)": ["DL Model Decal — Shadow Cloak Type II (DL80005A/B)", "Eclipse Backpack Parts (MG 1/100 Astray Frame / Strike Freedom / Buster)", "Metal Build Support Base"],
  "Gundam Astray Gold Frame (Alternative Strike Ver.)": ["DL Model Decal — Shadow Cloak Type II (DL80005A/B)", "Metal Build Support Base"],
  "Strike Freedom Gundam (Metal Build Festival 2024)": ["Metal Build Support Base"]
};
