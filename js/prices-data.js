// What each release was going for on the day in PRICE_CHECK.checked.
//   offers:  what a shop was asking, in stock that day. Not completed sales.
//            condition: "new" | "used" | "preorder" | "" (the shop does not say).
//   buyback: what Netoff, a shop in Japan, was paying for one, in yen. Two
//            amounts mean it lists the release twice, for example a rerun.
// The same barcode ties one release together across shops. Which release it is,
// and every buyback price, was matched by title. page is the last part of the address at that shop. Keyed by the exact name in js/manuals-data.js.
window.PRICE_CHECK = {
  checked: "2026-12-29",
  jpyPerUsd: 162.35,
  shops: {
    solaris: { name: "Solaris Japan", url: "https://solarisjapan.com/products/" },
    ninoma: { name: "Ninoma", url: "https://ninoma.com/products/" },
    kappa: { name: "Kappa Hobby", url: "https://www.kappahobby.com/products/" },
    netoff: { name: "Netoff", url: "https://www.netoff.co.jp/moetaku/detail/" }
  }
};
window.PRICES = {
  "God Gundam & God Gundam II (Second)": {
    offers: [
      { shop: "kappa", condition: "new", amount: 408.88, currency: "USD", page: "metal-build-burning-gundam-burning-gundam-second" }
    ],
    buyback: [{ amount: 10390, page: 208655 }]
  },
  "Zeta Gundam": {
    offers: [
      { shop: "kappa", condition: "new", amount: 398.88, currency: "USD", page: "metal-build-zeta-gundam" },
      { shop: "ninoma", condition: "", amount: 58837, currency: "JPY", page: "metal-build-mobile-suit-zeta-gundam-zeta-gundam" }
    ],
    buyback: [{ amount: 16740, page: 192776 }]
  },
  "Hi-ν Gundam": {
    offers: [
      { shop: "kappa", condition: "new", amount: 358.88, currency: "USD", page: "metal-build-hi-v-gundam" },
      { shop: "ninoma", condition: "", amount: 46032, currency: "JPY", page: "metal-build-mobile-suit-gundam-chars-counterattack-beltorchikas-children-hi-nu-gundam" },
      { shop: "solaris", condition: "new", amount: 279.39, currency: "USD", page: "metal-build-hi-v-gundam-mobile-suit-gundam-chars-counterattack-beltorchikas-children" },
      { shop: "solaris", condition: "used", amount: 223.94, currency: "USD", page: "metal-build-hi-v-gundam-mobile-suit-gundam-chars-counterattack-beltorchikas-children" }
    ],
    buyback: [{ amount: 16390, page: 106269 }, { amount: 17450, page: 223572 }]
  },
  "Hyper Mega Bazooka Launcher Option Set (Hi-ν Gundam)": {
    buyback: [{ amount: 9550, page: 114072 }]
  },
  "Kämpfer": {
    offers: [
      { shop: "solaris", condition: "used", amount: 398.81, currency: "USD", page: "kidou-senshi-gundam-0080-pocket-no-naka-no-sensou-ms-18e-kampfer-metal-build-bandai-spirits" }
    ],
    buyback: [{ amount: 32880, page: 162171 }]
  },
  "00 Qan[T] Full Saber": {
    buyback: [{ amount: 30740, page: 183504 }]
  },
  "00 Qan[T] Full Saber Option Set": {
    buyback: [{ amount: 2880, page: 205822 }]
  },
  "Gundam Dynames Saga": {
    buyback: [{ amount: 14350, page: 188929 }]
  },
  "Gundam Exia (Store Limited Edition)": {
    buyback: [{ amount: 16440, page: 209827 }]
  },
  "Gundam Dynames & Devise Dynames": {
    buyback: [{ amount: 25730, page: 117261 }]
  },
  "GN Arms Type-D Option Set": {
    buyback: [{ amount: 14740, page: 170445 }]
  },
  "GN Arms Type-E": {
    buyback: [{ amount: 37000, page: 117661 }]
  },
  "Gundam Devise Exia": {
    offers: [
      { shop: "ninoma", condition: "", amount: 41561, currency: "JPY", page: "metal-build-mobile-suit-gundam-00-revealed-chronicle-gundam-devise-exia" }
    ],
    buyback: [{ amount: 11900, page: 104048 }]
  },
  "Proto XN Unit": {
    buyback: [{ amount: 3140, page: 123151 }]
  },
  "Gundam Astraea II": {
    buyback: [{ amount: 11900, page: 123153 }]
  },
  "Gundam Astray Blue Frame Full Weapon Equipped (Project Astray)": {
    buyback: [{ amount: 24690, page: 181256 }]
  },
  "Sniper Pack": {
    buyback: [{ amount: 1420, page: 105601 }]
  },
  "Destiny Gundam Full Package (Metal Build Festival 2024)": {
    buyback: [{ amount: 23590, page: 174071 }]
  },
  "Strike Freedom Gundam (Metal Build Festival 2024)": {
    buyback: [{ amount: 22740, page: 174070 }]
  },
  "Strike Freedom Gundam Wings of Light Option Set (Re-Package)": {
    buyback: [{ amount: 1680, page: 188724 }]
  },
  "Providence Gundam": {
    buyback: [{ amount: 21750, page: 123735 }]
  },
  "Strike Gundam (Heliopolis Rollout Ver.)": {
    buyback: [{ amount: 11380, page: 109485 }]
  },
  "Freedom Gundam Concept 2 (Snow Sparkle Ver.)": {
    buyback: [{ amount: 17450, page: 121234 }]
  },
  "Gundam Astray Gold Frame (Alternative Strike Ver.)": {
    buyback: [{ amount: 6840, page: 119289 }]
  },
  "Divine Striker (Alternative Strike Ver.)": {
    buyback: [{ amount: 4720, page: 119290 }]
  },
  "Lightning Striker (Alternative Strike Ver.)": {
    offers: [
      { shop: "kappa", condition: "new", amount: 183.88, currency: "USD", page: "metal-build-lightning-striker-alternative-strike-ver" }
    ],
    buyback: [{ amount: 2870, page: 119682 }]
  },
  "Aile Striker (Store Limited Edition)": {
    buyback: [{ amount: 3410, page: 124526 }]
  },
  "Launcher Striker (Metal Build 10th Ver.)": {
    buyback: [{ amount: 4460, page: 110010 }]
  },
  "Sword Striker (Metal Build 10th Ver.)": {
    buyback: [{ amount: 4460, page: 113992 }]
  },
  "I.W.S.P.": {
    offers: [
      { shop: "kappa", condition: "new", amount: 178.88, currency: "USD", page: "metal-build-i-w-s-p" }
    ],
    buyback: [{ amount: 3670, page: 111603 }]
  },
  "Ootori": {
    buyback: [{ amount: 4400, page: 170025 }]
  },
  "Strike Noir Gundam (Alternative Strike Ver.)": {
    buyback: [{ amount: 20540, page: 113446 }]
  },
  "Strike Rouge Grand Slam Equipped Type": {
    buyback: [{ amount: 10140, page: 112653 }]
  },
  "Flight Unit Option Set (Alternative Strike Ver.)": {
    buyback: [{ amount: 800, page: 67145 }]
  },
  "Astray Ddraig Head Option Set": {
    buyback: [{ amount: 3140, page: 109426 }]
  },
  "Gundam Astray Red Dragonics": {
    buyback: [{ amount: 31460, page: 109337 }, { amount: 37000, page: 117782 }, { amount: 28220, page: 108916 }]
  },
  "Evangelion Unit-00 & Unit-00 Kai": {
    offers: [
      { shop: "ninoma", condition: "", amount: 39205, currency: "JPY", page: "evangelion-metal-build-eva-00-eva-00-kai" },
      { shop: "solaris", condition: "new", amount: 259.66, currency: "USD", page: "metal-build-evangelion-unit-00-unit-00-kai" }
    ],
    buyback: [{ amount: 14170, page: 105359 }]
  },
  "Arms Set for Evangelion": {
    offers: [
      { shop: "ninoma", condition: "", amount: 6579, currency: "JPY", page: "evangelion-metal-build-series-armed-set" },
      { shop: "solaris", condition: "new", amount: 39.54, currency: "USD", page: "metal-build-evangelion-weapon-shin-seiki-evangelion-metal-build-arms-set-for-evangelion-bandai-spirits" },
      { shop: "solaris", condition: "used", amount: 36.97, currency: "USD", page: "metal-build-evangelion-weapon-shin-seiki-evangelion-metal-build-arms-set-for-evangelion-bandai-spirits" }
    ],
    buyback: [{ amount: 730, page: 108840 }]
  },
  "Crossbone Gundam X-0 Full Cloth": {
    buyback: [{ amount: 16920, page: 109428 }]
  },
  "Crossbone Gundam X-1 (Patchwork)": {
    buyback: [{ amount: 11900, page: 122051 }]
  },
  "Crossbone Gundam X-1 Half Cloth (Kincade Custom)": {
    buyback: [{ amount: 16440, page: 201524 }]
  },
  "Laevatein (Arbalest Reference)": {
    buyback: [{ amount: 15300, page: 120756 }]
  },
  "XL-3 Booster for Laevatein Option Set": {
    buyback: [{ amount: 8660, page: 169317 }]
  },
  "Crossbone Gundam X-1": {
    offers: [
      { shop: "ninoma", condition: "", amount: 39323, currency: "JPY", page: "xm-x1-f97-crossbone-gundam-x-1-metal-build-kidou-senshi-crossbone-gundam-bandai-ninoma" },
      { shop: "solaris", condition: "new", amount: 237.33, currency: "USD", page: "kidou-senshi-crossbone-gundam-xm-x1-f97-crossbone-gundam-x-1-metal-build-bandai" },
      { shop: "solaris", condition: "used", amount: 235.41, currency: "USD", page: "kidou-senshi-crossbone-gundam-xm-x1-f97-crossbone-gundam-x-1-metal-build-bandai" }
    ],
    buyback: [{ amount: 13030, page: 57938 }]
  },
  "Freedom Gundam Concept 2": {
    offers: [
      { shop: "kappa", condition: "new", amount: 323.88, currency: "USD", page: "metal-build-freedom-gundam-concept-2-re-run" },
      { shop: "ninoma", condition: "", amount: 42873, currency: "JPY", page: "gundam-seed-destiny-metal-build-freedom-gundam-concept-2" }
    ],
    buyback: [{ amount: 19990, page: 210561 }, { amount: 13860, page: 69328 }]
  },
  "Evangelion Unit-01 30th with the Spear of Gaius": {
    offers: [
      { shop: "kappa", condition: "new", amount: 318.88, currency: "USD", page: "metal-build-evangelion-test-type-01-30th-with-the-spear-of-gaius" },
      { shop: "ninoma", condition: "", amount: 29920, currency: "JPY", page: "metal-build-evangelion-series-evangelion-test-type-01-30th-with-the-spear-of-gaius" },
      { shop: "solaris", condition: "new", amount: 249.68, currency: "USD", page: "shin-evangelion-gekijouban-eva-01-metal-build-30th-with-the-spear-of-gaius-bandai-spirits" }
    ],
    buyback: [{ amount: 7450, page: 220536 }]
  },
  "Providence Gundam (Climax Battle Ver.)": {
    buyback: [{ amount: 25390, page: 222796 }]
  },
  "1.5 Gundam": {
    buyback: [{ amount: 21680, page: 211275 }]
  },
  "Gundam Barbatos (4th Form) + Boomerang Mace": {
    offers: [
      { shop: "kappa", condition: "new", amount: 308.88, currency: "USD", page: "metal-build-gundam-barbatos-4th-form-boomerang-mace" }
    ],
    buyback: [{ amount: 14850, page: 235881 }]
  },
  "Hi-ν Gundam (Metal Build Expo)": {
    buyback: [{ amount: 26440, page: 223587 }]
  },
  "Evangelion Unit-00 & Unit-00 Kai 30th with the Spear of Longinus": {
    offers: [
      { shop: "kappa", condition: "new", amount: 338.88, currency: "USD", page: "metal-build-evangelion-proto-type-00-00-30th-with-the-spear-of-longinus" }
    ]
  },
  "Strike Freedom Gundam (Revival Ver.)": {
    offers: [
      { shop: "kappa", condition: "new", amount: 318.88, currency: "USD", page: "metal-build-strike-freedom-gundam-revival-ver" },
      { shop: "solaris", condition: "used", amount: 289.04, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-revival-ver-bandai-spirits" },
      { shop: "solaris", condition: "new", amount: 312.14, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-revival-ver-bandai-spirits" }
    ],
    buyback: [{ amount: 26450, page: 224204 }]
  },
  "Force Impulse Gundam": {
    buyback: [{ amount: 14850, page: 222826 }]
  },
  "Kamen Rider Zero-One": {
    offers: [
      { shop: "kappa", condition: "new", amount: 292.88, currency: "USD", page: "metal-build-kamen-rider-zero-one" }
    ],
    buyback: [{ amount: 8890, page: 221973 }]
  },
  "Evangelion Unit-01 (Store Limited Edition)": {
    buyback: [{ amount: 11620, page: 210144 }]
  },
  "Hyper Mega Launcher Option Set": {
    buyback: [{ amount: 6270, page: 212737 }]
  },
  "Lancelot Albion Zero (Dragon Scale)": {
    buyback: [{ amount: 13860, page: 200544 }]
  },
  "Lancelot Albion (Dragon Scale)": {
    offers: [
      { shop: "solaris", condition: "new", amount: 302.28, currency: "USD", page: "code-geass-hangyaku-no-lelouch-z-01z-lancelot-albion-metal-build-metal-build-dragon-scale-bandai-spirits-shop-exclusive" },
      { shop: "solaris", condition: "used", amount: 223.09, currency: "USD", page: "code-geass-hangyaku-no-lelouch-z-01z-lancelot-albion-metal-build-metal-build-dragon-scale-bandai-spirits-shop-exclusive" }
    ],
    buyback: [{ amount: 18220, page: 171035 }]
  },
  "Marishiten -Pure Elements Guren- (Dragon Scale)": {
    buyback: [{ amount: 13030, page: 189487 }]
  },
  "Guren S.E.I.T.E.N. Eight Elements (Dragon Scale)": {
    buyback: [{ amount: 10140, page: 108915 }]
  },
  "Sirbine -White Hallows- (Dragon Scale)": {
    buyback: [{ amount: 18220, page: 225203 }]
  },
  "Sirbine (Dragon Scale)": {
    buyback: [{ amount: 10390, page: 120505 }]
  },
  "Bellvine (Dragon Scale)": {
    buyback: [{ amount: 20570, page: 190268 }]
  },
  "Ryujinmaru (Dragon Scale) 35th Anniversary Edition": {
    offers: [
      { shop: "ninoma", condition: "", amount: 26140, currency: "JPY", page: "metal-build-dragon-scale-mashin-hero-wataru-ryujinmaru-35th-anniversary-edition" }
    ],
    buyback: [{ amount: 10370, page: 181906 }]
  },
  "Ryuoumaru (Dragon Scale)": {
    offers: [
      { shop: "ninoma", condition: "", amount: 27317, currency: "JPY", page: "metal-build-dragon-scale-mashin-hero-wataru-ryuoumaru" }
    ],
    buyback: [{ amount: 7910, page: 177816 }]
  },
  "Shin Getter 1 (Dragon Scale)": {
    offers: [
      { shop: "kappa", condition: "new", amount: 278.88, currency: "USD", page: "metal-build-dragon-scale-shin-getter-1" }
    ],
    buyback: [{ amount: 4350, page: 122740 }]
  },
  "00 Gundam Seven Sword": {
    offers: [
      { shop: "solaris", condition: "used", amount: 131.65, currency: "USD", page: "kidou-senshi-gundam-00-kidou-senshi-gundam-00v-gn-0000-00-gundam-gn-0000-7s-00-gundam-seven-sword-metal-build-1-100-bandai" }
    ],
    buyback: [{ amount: 13030, page: 6478 }]
  },
  "00 Gundam (Trans-Am Raiser)": {
    buyback: [{ amount: 45930, page: 6479 }]
  },
  "Freedom Gundam (Prism Coat Ver.)": {
    buyback: [{ amount: 21750, page: 38388 }]
  },
  "00 Raiser": {
    buyback: [{ amount: 15870, page: 28940 }]
  },
  "Gundam Exia Repair": {
    buyback: [{ amount: 27160, page: 28743 }]
  },
  "Destiny Gundam": {
    offers: [
      { shop: "solaris", condition: "used", amount: 238.66, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x42s-destiny-gundam-metal-build-1-100-bandai" }
    ],
    buyback: [{ amount: 15870, page: 28991 }]
  },
  "Gundam Exia (Trans-Am Ver.)": {
    buyback: [{ amount: 29390, page: 30236 }]
  },
  "Laevatein": {
    offers: [
      { shop: "solaris", condition: "used", amount: 126.46, currency: "USD", page: "full-metal-panic-arx-8-laevatein-metal-build-bandai" }
    ],
    buyback: [{ amount: 2520, page: 29395 }]
  },
  "Freedom Gundam": {
    offers: [
      { shop: "ninoma", condition: "", amount: 30001, currency: "JPY", page: "metal-build-freedam-gundam" },
      { shop: "solaris", condition: "new", amount: 181.72, currency: "USD", page: "kidou-senshi-gundam-seed-zgmf-x10a-freedom-gundam-metal-build-1-100-bandai" },
      { shop: "solaris", condition: "used", amount: 148.05, currency: "USD", page: "kidou-senshi-gundam-seed-zgmf-x10a-freedom-gundam-metal-build-1-100-bandai" }
    ],
    buyback: [{ amount: 5150, page: 6481 }]
  },
  "Gundam Avalanche Exia": {
    buyback: [{ amount: 19570, page: 30871 }]
  },
  "Gundam Astray Gold Frame Amatsu Mina": {
    offers: [
      { shop: "ninoma", condition: "", amount: 42948, currency: "JPY", page: "mbf-p01-reamatu-gundam-astray-gold-frame-amatsu-metal-build-amatsu-mina-kidou-senshi-gundam-seed-astray-bandai" },
      { shop: "solaris", condition: "new", amount: 260.56, currency: "USD", page: "kidou-senshi-gundam-seed-astray-mbf-p01-gundam-astray-gold-frame-amatsu-metal-build-amatsu-mina-sky-of-declaration-bandai" },
      { shop: "solaris", condition: "used", amount: 117.96, currency: "USD", page: "kidou-senshi-gundam-seed-astray-mbf-p01-gundam-astray-gold-frame-amatsu-metal-build-amatsu-mina-sky-of-declaration-bandai" }
    ],
    buyback: [{ amount: 10080, page: 33778 }]
  },
  "Strike Freedom Gundam": {
    offers: [
      { shop: "ninoma", condition: "", amount: 46043, currency: "JPY", page: "zgmf-x20a-strike-freedom-gundam-metal-build-kidou-senshi-gundam-seed-destiny-bandai" },
      { shop: "solaris", condition: "new", amount: 297.67, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-bandai" },
      { shop: "solaris", condition: "used", amount: 305.05, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-bandai" }
    ],
    buyback: [{ amount: 9310, page: 36458 }]
  },
  "Gundam Astray Red Frame": {
    offers: [
      { shop: "ninoma", condition: "", amount: 39441, currency: "JPY", page: "mbf-p02-gundam-astray-red-frame-1-100-scale-metal-build-kidou-senshi-gundam-seed-astray-bandai" },
      { shop: "solaris", condition: "new", amount: 238.64, currency: "USD", page: "kidou-senshi-gundam-seed-astray-mbf-p02-gundam-astray-red-frame-metal-build-1-100-bandai" },
      { shop: "solaris", condition: "used", amount: 146.02, currency: "USD", page: "kidou-senshi-gundam-seed-astray-mbf-p02-gundam-astray-red-frame-metal-build-1-100-bandai" }
    ],
    buyback: [{ amount: 11620, page: 35609 }]
  },
  "Flight Unit Option Set": {
    buyback: [{ amount: 1230, page: 35610 }]
  },
  "Destiny Gundam (Heine Custom)": {
    buyback: [{ amount: 15300, page: 34999 }]
  },
  "Strike Freedom Gundam Wings of Light Option Set": {
    buyback: [{ amount: 630, page: 36460 }]
  },
  "Gundam Exia & Exia Repair III": {
    buyback: [{ amount: 10910, page: 6480 }]
  },
  "Destiny Gundam (Full Package)": {
    buyback: [{ amount: 18220, page: 36444 }]
  },
  "Destiny Gundam Wings of Light Option Set": {
    buyback: [{ amount: 9430, page: 41308 }]
  },
  "Gundam Astray Blue Frame Full Weapon Equipped": {
    offers: [
      { shop: "ninoma", condition: "", amount: 41771, currency: "JPY", page: "mbf-p03-gundam-astray-blue-frame-metal-build-full-weapon-equipped-kidou-senshi-gundam-seed-astray-bandai" },
      { shop: "solaris", condition: "new", amount: 263.29, currency: "USD", page: "kidou-senshi-gundam-seed-astray-mbf-p03-gundam-astray-blue-frame-metal-build-full-weapon-equipped-bandai" }
    ],
    buyback: [{ amount: 8190, page: 38740 }]
  },
  "Gundam F91": {
    offers: [
      { shop: "ninoma", condition: "", amount: 39182, currency: "JPY", page: "f91-gundam-f91-metal-build-kidou-senshi-gundam-f91-bandai" },
      { shop: "solaris", condition: "new", amount: 236.46, currency: "USD", page: "kidou-senshi-gundam-f91-f91-gundam-f91-metal-build-bandai-1" },
      { shop: "solaris", condition: "used", amount: 216.19, currency: "USD", page: "kidou-senshi-gundam-f91-f91-gundam-f91-metal-build-bandai-1" }
    ],
    buyback: [{ amount: 13600, page: 38741 }]
  },
  "Powered Red & 150 Gerbera Straight (Power) Option Set": {
    buyback: [{ amount: 26450, page: 39988 }]
  },
  "00 Gundam Seven Sword G": {
    offers: [
      { shop: "solaris", condition: "used", amount: 288.23, currency: "USD", page: "kidou-senshi-gundam-00-kidou-senshi-gundam-00v-gn-0000-00-gundam-gn-0000gnhw-7sg-00-gundam-seven-sword-g-metal-build" }
    ],
    buyback: [{ amount: 11380, page: 40351 }]
  },
  "Gundam Astray Red Frame Kai": {
    buyback: [{ amount: 10910, page: 42391 }]
  },
  "Gundam F91 (Harrison Madin Custom)": {
    buyback: [{ amount: 17000, page: 43709 }]
  },
  "00 Qan[T]": {
    offers: [
      { shop: "ninoma", condition: "", amount: 54770, currency: "JPY", page: "gnt-0000-00-qan-t-metal-build-gekijouban-kidou-senshi-gundam-00-a-wakening-of-the-trailblazer-bandai" },
      { shop: "solaris", condition: "new", amount: 333.3, currency: "USD", page: "gekijouban-kidou-senshi-gundam-00-a-wakening-of-the-trailblazer-gnt-0000-00-qant-metal-build-bandai" },
      { shop: "solaris", condition: "used", amount: 213.2, currency: "USD", page: "gekijouban-kidou-senshi-gundam-00-a-wakening-of-the-trailblazer-gnt-0000-00-qant-metal-build-bandai" }
    ],
    buyback: [{ amount: 10640, page: 41067 }]
  },
  "Mazinger Z": {
    offers: [
      { shop: "solaris", condition: "used", amount: 234.93, currency: "USD", page: "mazinger-z-infinity-2018-mazinger-z-metal-build-bandai-1" }
    ],
    buyback: [{ amount: 12370, page: 42660 }]
  },
  "Gundam Exia (10th Anniversary Edition)": {
    buyback: [{ amount: 25390, page: 43892 }]
  },
  "Arbalest Ver.IV": {
    buyback: [{ amount: 9280, page: 42847 }]
  },
  "Gundam Astraea Type-F (GN Heavy Weapon Set)": {
    buyback: [{ amount: 21160, page: 43891 }]
  },
  "Laevatein Ver.IV": {
    offers: [
      { shop: "solaris", condition: "used", amount: 200.35, currency: "USD", page: "full-metal-panic-invisible-victory-arx-8-laevatein-metal-build-ver-iv-bandai" }
    ],
    buyback: [{ amount: 5900, page: 43710 }]
  },
  "Aile Strike Gundam": {
    offers: [
      { shop: "ninoma", condition: "", amount: 38240, currency: "JPY", page: "metal-build-mobile-suit-gundam-seed-aile-strike-gundam" },
      { shop: "solaris", condition: "new", amount: 310.03, currency: "USD", page: "kidou-senshi-gundam-seed-gat-x105-strike-gundam-gat-x105-aqm-e-x01-aile-strike-gundam-metal-build-bandai" },
      { shop: "solaris", condition: "used", amount: 256.76, currency: "USD", page: "kidou-senshi-gundam-seed-gat-x105-strike-gundam-gat-x105-aqm-e-x01-aile-strike-gundam-metal-build-bandai" }
    ],
    buyback: [{ amount: 10100, page: 44991 }]
  },
  "Strike Freedom Gundam (Soul Blue Ver.)": {
    offers: [
      { shop: "solaris", condition: "new", amount: 534.19, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-soul-blue-ver-bandai-spirits" },
      { shop: "solaris", condition: "used", amount: 370.62, currency: "USD", page: "kidou-senshi-gundam-seed-destiny-zgmf-x20a-strike-freedom-gundam-metal-build-soul-blue-ver-bandai-spirits" }
    ],
    buyback: [{ amount: 15990, page: 56990 }]
  },
  "Avalung Dash Option Set for Gundam Astraea Type-F": {
    buyback: [{ amount: 4190, page: 55505 }]
  },
  "Gernsback Ver.IV": {
    buyback: [{ amount: 9310, page: 55094 }]
  },
  "Gunbarrel Striker": {
    offers: [
      { shop: "solaris", condition: "new", amount: 267.7, currency: "USD", page: "kidou-senshi-gundam-seed-aqm-e-x04-gunbarrel-striker-metal-build" }
    ],
    buyback: [{ amount: 10370, page: 57940 }]
  },
  "Great Mazinger": {
    offers: [
      { shop: "ninoma", condition: "", amount: 40594, currency: "JPY", page: "great-mazinger-metal-build-mazinger-z-infinity-2018-bandai" },
      { shop: "solaris", condition: "new", amount: 246.24, currency: "USD", page: "mazinger-z-infinity-2018-great-mazinger-metal-build-bandai" },
      { shop: "solaris", condition: "used", amount: 178.55, currency: "USD", page: "mazinger-z-infinity-2018-great-mazinger-metal-build-bandai" }
    ],
    buyback: [{ amount: 13030, page: 58804 }]
  },
  "Gundam Astraea + Proto GN Hyper Mega Launcher": {
    buyback: [{ amount: 12370, page: 58803 }]
  },
  "Strike Gundam": {
    buyback: [{ amount: 6790, page: 66643 }]
  },
  "00 Raiser (Designer's Blue Ver.)": {
    buyback: [{ amount: 22930, page: 68925 }]
  },
  "Crossbone Gundam X-2": {
    buyback: [{ amount: 17000, page: 65951 }]
  },
  "Evangelion Unit-02": {
    offers: [
      { shop: "ninoma", condition: "", amount: 42972, currency: "JPY", page: "eva-02-metal-build-evangelion-shin-gekijouban-bandai-spirits" },
      { shop: "solaris", condition: "used", amount: 176.96, currency: "USD", page: "evangelion-shin-gekijouban-eva-02-metal-build-bandai-spirits" }
    ],
    buyback: [{ amount: 10140, page: 59355 }]
  },
  "Gundam Astray Red Frame Kai (Alternative Strike Ver.)": {
    offers: [
      { shop: "ninoma", condition: "", amount: 59214, currency: "JPY", page: "metal-build-mobile-suit-gundam-seed-astray-gundam-astray-red-frame-kai-alternative-strike-ver" },
      { shop: "solaris", condition: "new", amount: 361.12, currency: "USD", page: "kidou-senshi-gundam-seed-vs-astray-mbf-p02kai-gundam-astray-red-frame-kai-metal-build-alternative-strike-ver-bandai-spirits" },
      { shop: "solaris", condition: "used", amount: 298.14, currency: "USD", page: "kidou-senshi-gundam-seed-vs-astray-mbf-p02kai-gundam-astray-red-frame-kai-metal-build-alternative-strike-ver-bandai-spirits" }
    ],
    buyback: [{ amount: 16440, page: 65607 }]
  },
  "High Maneuver Test Pack for Gundam Astraea": {
    buyback: [{ amount: 18220, page: 67947 }]
  },
  "Evangelion Unit-01 (EVA2020)": {
    offers: [
      { shop: "solaris", condition: "new", amount: 252.43, currency: "USD", page: "shin-evangelion-gekijouban-eva-01-metal-build-eva2020-bandai-spirits" }
    ],
    buyback: [{ amount: 16440, page: 71282 }]
  },
  "Gundam Exia Repair IV": {
    buyback: [{ amount: 22160, page: 69111 }]
  },
  "Gundam Astray Blue Frame Second Revise": {
    buyback: [{ amount: 18510, page: 70012 }]
  },
  "Launcher Striker": {
    buyback: [{ amount: 3930, page: 72681 }, { amount: 3090, page: 174832 }]
  },
  "Aile Striker": {
    buyback: [{ amount: 3670, page: 84741 }]
  },
  "Gundam Astray Gold Frame Amatsu Hana (Ver. Hana)": {
    buyback: [{ amount: 17450, page: 70510 }]
  },
  "Evangelion Unit-02 (EVA2020)": {
    buyback: [{ amount: 10390, page: 70658 }]
  },
  "Destiny Gundam (Soul Red Ver.)": {
    buyback: [{ amount: 23510, page: 70375 }]
  },
  "Sword Striker": {
    buyback: [{ amount: 2100, page: 73013 }, { amount: 3670, page: 174831 }]
  },
  "Lightning Striker": {
    buyback: [{ amount: 1960, page: 72503 }]
  },
  "Gundam F91 (Chronicle White Ver.)": {
    offers: [
      { shop: "ninoma", condition: "", amount: 66287, currency: "JPY", page: "metal-build-mobile-suit-gundam-f91-gundam-f91-chronicle-white-ver" }
    ],
    buyback: [{ amount: 20570, page: 73742 }]
  },
  "Crossbone Gundam X-1 Full Cloth": {
    buyback: [{ amount: 16920, page: 73794 }]
  },
  "Gundam Astray Gold Frame Amatsu Mina (Princess of the Sky Ver.)": {
    offers: [
      { shop: "ninoma", condition: "", amount: 42454, currency: "JPY", page: "metal-build-mobile-suit-gundam-seed-astray-gundam-astray-gold-frame-amatsu-mina-princess-of-the-sky-ver" }
    ],
    buyback: [{ amount: 15300, page: 82435 }]
  },
  "Gundam Dynames Repair III": {
    offers: [
      { shop: "ninoma", condition: "", amount: 46347, currency: "JPY", page: "metal-build-gundam-00-festival-10-re-vision-gundam-dynames-repair-iii" },
      { shop: "solaris", condition: "new", amount: 287.51, currency: "USD", page: "metal-build-gundam-dynames-repair-iii-gundam-00-festival-10-re-vision" },
      { shop: "solaris", condition: "used", amount: 278.16, currency: "USD", page: "metal-build-gundam-dynames-repair-iii-gundam-00-festival-10-re-vision" }
    ],
    buyback: [{ amount: 18220, page: 82663 }]
  },
  "Ryujinmaru (Dragon Scale)": {
    offers: [
      { shop: "ninoma", condition: "", amount: 28824, currency: "JPY", page: "metal-build-dragon-scale-mashin-hero-wataru-ryujinmaru" },
      { shop: "solaris", condition: "new", amount: 174.04, currency: "USD", page: "metal-build-dragon-scale-ryujinmaru-mashin-hero-wataru" },
      { shop: "solaris", condition: "used", amount: 130.42, currency: "USD", page: "metal-build-dragon-scale-ryujinmaru-mashin-hero-wataru" }
    ],
    buyback: [{ amount: 4500, page: 82664 }]
  },
  "Crossbone Gundam X-3": {
    buyback: [{ amount: 8430, page: 85784 }]
  },
  "Strike Gundam (Metal Build 10th Ver.)": {
    buyback: [{ amount: 10730, page: 102243 }]
  },
  "Aile Striker (Metal Build 10th Ver.)": {
    buyback: [{ amount: 2100, page: 102242 }]
  },
  "Strike Rouge Ootori Equipped Type": {
    buyback: [{ amount: 13030, page: 88215 }]
  },
  "Trans-Am Raiser Full Particle Ver. (10th Anniversary)": {
    buyback: [{ amount: 16440, page: 85753 }]
  },
  "Gundam Astraea Type-X Finsternis": {
    buyback: [{ amount: 16390, page: 103808 }]
  },
  "Justice Gundam": {
    offers: [
      { shop: "ninoma", condition: "", amount: 65099, currency: "JPY", page: "mobile-suit-gundam-seed-metal-build-justice-gundam" },
      { shop: "solaris", condition: "new", amount: 394.41, currency: "USD", page: "metal-build-justice-gundam-mobile-suit-gundam-seed" },
      { shop: "solaris", condition: "used", amount: 279.05, currency: "USD", page: "metal-build-justice-gundam-mobile-suit-gundam-seed" }
    ],
    buyback: [{ amount: 24100, page: 88097 }]
  },
  "Lohengrin Launcher": {
    buyback: [{ amount: 730, page: 104014 }]
  },
  "Evangelion Unit-01": {
    offers: [
      { shop: "ninoma", condition: "", amount: 35323, currency: "JPY", page: "evangelion-metal-build-eva-01" },
      { shop: "solaris", condition: "new", amount: 249.4, currency: "USD", page: "evangelion-shin-gekijouban-eva-01-metal-build-bandai" }
    ],
    buyback: [{ amount: 10910, page: 58242 }]
  },
  "Gundam Astray Red Frame (Project Astray)": {
    buyback: [{ amount: 19400, page: 189023 }]
  },
  "Nirvash type ZERO RS": {
    buyback: [{ amount: 14850, page: 262802 }]
  },
  "Gundam Barbatos Option Set": {
    offers: [
      { shop: "kappa", condition: "new", amount: 198.88, currency: "USD", page: "metal-build-gundam-barbatos-option-set" }
    ],
    buyback: [{ amount: 6080, page: 260834 }]
  },
  "Hatsune Miku": {
    offers: [
      { shop: "ninoma", condition: "", amount: 30855, currency: "JPY", page: "metal-build-hatsune-miku" },
      { shop: "solaris", condition: "new", amount: 226.51, currency: "USD", page: "piapro-characters-vocaloid-hatsune-miku-metal-build-metal-build-ex-bandai-spirits" },
      { shop: "solaris", condition: "used", amount: 244, currency: "USD", page: "piapro-characters-vocaloid-hatsune-miku-metal-build-metal-build-ex-bandai-spirits" }
    ],
    buyback: [{ amount: 17000, page: 250594 }]
  },
  "HWS Option Set for Hi-ν Gundam": {
    buyback: [{ amount: 11620, page: 272701 }]
  },
  "Kamen Rider Ark-One": {
    offers: [
      { shop: "kappa", condition: "preorder", amount: 268.88, currency: "USD", page: "metal-build-kamen-rider-ark-one" }
    ]
  },
  "Lancelot Albion (Dragon Scale) 20th Anniversary Edition": {
    offers: [
      { shop: "kappa", condition: "preorder", amount: 340.88, currency: "USD", page: "metal-build-dragon-scale-lancelot-albion-20th-anniversary-edition" },
      { shop: "solaris", condition: "preorder", amount: 316.45, currency: "USD", page: "code-geass-hangyaku-no-lelouch-z-01z-lancelot-albion-metal-build-metal-build-dragon-scale-20th-anniversary-edition-bandai-spirits" }
    ]
  },
  "Ikaruga": {
    offers: [
      { shop: "kappa", condition: "preorder", amount: 358.88, currency: "USD", page: "metal-build-ikaruga" },
      { shop: "solaris", condition: "preorder", amount: 318.06, currency: "USD", page: "knights-magic-ikaruga-metal-build-metal-build-ex-bandai-spirits" }
    ]
  }
};

// Each release carries its own prices, the way it carries its origin.
(window.MANUALS || []).forEach(function (m) {
  if (Object.prototype.hasOwnProperty.call(window.PRICES, m.name)) m.prices = window.PRICES[m.name];
});
