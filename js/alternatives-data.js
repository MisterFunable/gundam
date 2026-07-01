window.ALT_CATEGORIES = [
  { key: "All", label: "All" },
  { key: "Stand", label: "Stands" },
  { key: "Weapon", label: "Weapons & Effects" },
  { key: "Part", label: "Replacement Parts" },
  { key: "LED", label: "LED / Lighting" },
  { key: "Display", label: "Display Cases" },
  { key: "Tool", label: "Tools & Paint" }
];

/**
 * Alternative schema:
 *   name           string   — required, unique
 *   category       string   — must match a key in ALT_CATEGORIES
 *   price          string   — free-form ("$4–8", "$25", "varies")
 *   vendor         string   — display label ("AliExpress", "Amazon", "Multiple")
 *   url            string   — primary shop link
 *   image          string   — cover thumbnail (relative or absolute)
 *   gallery        string[] — optional additional images shown in the detail modal
 *   fits           string[] — short compatibility chips (e.g. "3mm peg", "Metal Build")
 *   compatibleWith string[] — exact manual names from MANUALS[] to link back to
 *   notes          string   — one-line summary shown on the card
 *   description    string   — long-form details shown only in the detail modal
 *   sourceUrl      string   — optional proof link (review, blog, video)
 *   sourceLabel    string   — label for the proof link ("Compatibility post", "Review video")
 */
window.ALTERNATIVES = [
  {
    name: "Universal Action Base (Clear)",
    category: "Stand",
    price: "$4–8",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/w/wholesale-gundam-action-base.html",
    image: "",
    gallery: [],
    fits: ["Metal Build", "1/144", "1/100"],
    compatibleWith: ["Strike Gundam", "Gundam Exia", "God Gundam"],
    notes: "Generic clone of Bandai Action Base 1/2. Fits most Metal Build torso mounts.",
    description: "The knockoff clear stands sold in packs of 3–5 on AliExpress work as drop-in replacements for Bandai Action Base 1 and 2. The peg is 3mm; the base plate is thinner than Bandai's, so add a coin under the base if a heavy figure with wings tips it.",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Effect Parts Set (Beam / Muzzle Flash)",
    category: "Weapon",
    price: "$6–15",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/w/wholesale-gundam-effect-parts.html",
    image: "",
    gallery: [],
    fits: ["3mm peg"],
    compatibleWith: ["Strike Gundam", "Gundam Exia", "God Gundam", "Strike Freedom Gundam (Festival Ver. 2024)"],
    notes: "Translucent beam sabers, muzzle blasts, thruster flames. Verify peg diameter.",
    description: "Third-party effect part sets typically match the 3mm peg standard shared across Metal Build, MG, and RG kits. Some sets include a 5mm adapter for older kits. Best value is the 20+ piece variety pack.",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "3mm Micro LED Kit (USB)",
    category: "LED",
    price: "$8–20",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/w/wholesale-gundam-led-kit.html",
    image: "",
    gallery: [],
    fits: ["Head cameras", "Thrusters", "Weapon barrels"],
    compatibleWith: ["Hi-ν Gundam", "Strike Freedom Gundam (Festival Ver. 2024)"],
    notes: "Warm/cold white and RGB variants. 1.8mm for eyes, 3mm for thrusters.",
    description: "Pre-wired micro LED kits with USB power banks are the least invasive way to light a Metal Build. Route wiring through existing thruster holes; a small drill on the backpack is often needed. RGB versions include a small controller module.",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Acrylic Display Case",
    category: "Display",
    price: "$15–60",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/w/wholesale-acrylic-display-case-gundam.html",
    image: "",
    gallery: [],
    fits: ["Metal Build ~18cm", "MG ~18cm"],
    compatibleWith: ["Strike Freedom Gundam (Festival Ver. 2024)"],
    notes: "20×20×30cm minimum for figures with wings or effects.",
    description: "Acrylic (not polystyrene) cases resist yellowing. Look for a black base with pre-drilled action-base holes so the figure can pose mid-flight inside the case.",
    sourceUrl: "",
    sourceLabel: ""
  },
  {
    name: "Panel Line Marker Set",
    category: "Tool",
    price: "$3–6 each",
    vendor: "AliExpress",
    url: "https://www.aliexpress.com/w/wholesale-panel-line-marker.html",
    image: "",
    gallery: [],
    fits: ["All"],
    compatibleWith: [],
    notes: "Black, grey, brown variants. Cheap Gundam Marker GM301/302 substitute.",
    description: "Third-party fine-tip markers behave like Gundam Marker GM301 (extra thin) with a similar ink flow. Wipe excess with an eraser or a cotton swab dipped in Zippo lighter fluid.",
    sourceUrl: "",
    sourceLabel: ""
  }
];

window.MANUAL_ALT_LINKS = {
  "Strike Gundam": ["Universal Action Base (Clear)", "Effect Parts Set (Beam / Muzzle Flash)"],
  "Strike Freedom Gundam (Festival Ver. 2024)": ["Universal Action Base (Clear)", "Effect Parts Set (Beam / Muzzle Flash)", "Acrylic Display Case"],
  "Gundam Exia": ["Universal Action Base (Clear)", "Effect Parts Set (Beam / Muzzle Flash)"],
  "Hi-ν Gundam": ["Universal Action Base (Clear)", "3mm Micro LED Kit (USB)"],
  "God Gundam": ["Universal Action Base (Clear)", "Effect Parts Set (Beam / Muzzle Flash)"]
};
