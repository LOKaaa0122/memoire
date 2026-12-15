import type { Locale } from "./i18n";
import { LABELS_MN, PRODUCTS_MN } from "./i18n/products-mn";

export const COLORS: Record<string, string> = {
  Sand: "#d9c7ae", Sage: "#a9b8a0", Blush: "#e7c3bb", Cream: "#f4efe6", Navy: "#2f3b52", Ink: "#1d1d1b",
};
export const DARK = new Set(["Navy", "Ink"]);

export type Rect = { x: number; y: number; w: number; h: number };
export type TextSlot = {
  key: string; label: string; value: string; y: number; size: number;
  font: "serif" | "sans"; italic?: boolean; max?: number;
  x?: number; // horizontal centre (or left edge when align = "left"); defaults to the middle
  align?: "center" | "left";
  lines?: number; // > 1 = multi-line: wraps within w and edits as a textarea
  w?: number; // wrap width for multi-line text
};
// One printable face. Guides (stamp box, flap fold) show in the editor only, never in print files.
export type Side = { photo?: Rect; texts: TextSlot[]; stamp?: Rect; flap?: number /* fold apex y */; paper?: string /* fixed background, e.g. a book's first page; ignores the colour */ };
export type Design = Side & { name: string; back?: Omit<Side, "photo"> }; // back is text-only (one photo per design)
export type Product = {
  id: string; name: string; cat: string; price: number; w: number; h: number;
  printInches: number; // printed width; print file = printInches × 300 dpi
  blurb: string; color: string; designs: Design[];
  pair?: { id: string; kind: "inside" | "outside" }; // companion product: what goes inside it / what it goes in
  image?: string; // admin-uploaded preview photo (Blob path); set by lib/catalog.ts, else the preview is drawn
  book?: InsideDesign["book"]; // books: customer picks a premade inside design. Faces = cover + first page.
};

// Premade inside-page designs live in the inside_design table (seeded by scripts/seed-insides.mjs).
// Customers pick one and can't edit it. Drawn by drawInside() in lib/render.ts.
type Txt = string | { en: string; mn: string };
type Paint = { color?: string; w?: number };
export type InsideItem =
  | ({ t: "lines" | "dots" | "grid"; x0: number; x1: number; y0: number; y1: number; gap: number } & Paint)
  | ({ t: "line"; x0: number; y0: number; x1: number; y1: number } & Paint)
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string | null; r?: number }
  | { t: "circle"; x: number; y: number; r: number; fill?: string; stroke?: string }
  | { t: "photo"; x: number; y: number; w: number; h: number }
  | { t: "text"; x: number; y: number; text: Txt; size: number; font: "serif" | "sans"; color: string; italic?: boolean; spacing?: number; align?: CanvasTextAlign };
export type InsideDesign = { id: string; book: "notebook" | "album"; name: string; name_mn: string; spec: { items: InsideItem[] } };
export type InsideRef = Pick<InsideDesign, "id" | "name" | "name_mn">; // what a bag line / order keeps


// Reusable text slots (design units: px on a w×h canvas)
const kicker = (y: number, value: string): TextSlot => ({ key: "kicker", label: "Small heading", value, y, size: 18, font: "sans", max: 30 });
const title = (y: number, value: string, size = 64): TextSlot => ({ key: "title", label: "Main text", value, y, size, font: "serif", italic: true, max: 28 });
const sub = (y: number, value: string): TextSlot => ({ key: "sub", label: "Details", value, y, size: 24, font: "serif", max: 40 });
const line = (key: string, label: string, y: number, value: string): TextSlot => ({ key, label, value, y, size: 26, font: "serif", max: 40 });

// Envelope helpers. Text keys must be unique across front and back (they share one text map).
const STAMP: Rect = { x: 636, y: 34, w: 92, h: 112 };
const recipient = (x?: number, y = 250, size = 48): TextSlot[] => [
  { ...title(y, "Ms Ada Lovelace", size), label: "Recipient", x },
  { ...line("addr1", "Address line 1", y + 68, "12 St James's Square"), x },
  { ...line("addr2", "Address line 2", y + 110, "London SW1Y 4JH"), x },
];
const back = (monogram: boolean): Design["back"] => ({
  flap: 270,
  texts: [
    ...(monogram ? [{ ...title(150, "A & C", 64), key: "mono", label: "Monogram (flap)", max: 7 }] : []),
    { ...kicker(390, "FROM ADA & CHARLES"), key: "ret1", label: "Return name" },
    { ...line("ret2", "Return address", 432, "12 St James's Square, London SW1Y 4JH"), size: 22 },
  ],
});

// Letter helpers (the paper that goes inside the envelope)
const greeting = (y: number, value: string): TextSlot => ({ key: "greeting", label: "Greeting", value, y, size: 44, font: "serif", italic: true, max: 40, align: "left", x: 70 });
const body = (y: number, lines: number, value: string, align: "left" | "center" = "left"): TextSlot =>
  ({ key: "body", label: "Message", value, y, size: 24, font: "serif", max: 600, lines, w: 460, align, x: align === "left" ? 70 : 300 });
const signoff = (y: number, value: string): TextSlot => ({ key: "sign", label: "Sign-off", value, y, size: 34, font: "serif", italic: true, max: 40, align: "left", x: 70 });
const LETTER = "Thank you for being part of our story. We can't wait to celebrate with you this summer, and to share a few of the moments that made this year so special.";

// First page of a book (designable, printed as the second file). Keys unique across faces.
export const PAGE = "#fbf8f2"; // inside paper of books
const notebookFirst: Design["back"] = { paper: PAGE, texts: [
  { ...kicker(330, "THIS NOTEBOOK BELONGS TO"), key: "fp1", label: "Small heading" },
  { ...title(420, "Ada Lovelace", 56), key: "fp2", label: "Name" },
  { ...line("fp3", "Contact", 500, "If found, please return to ada@example.com"), size: 20, max: 60 },
] };
const albumFirst: Design["back"] = { paper: PAGE, texts: [
  { ...title(250, "Our story", 72), key: "fp1", label: "Title" },
  { ...sub(320, "The moments we never want to forget"), key: "fp2", max: 60 },
  { ...kicker(380, "2020 – 2027"), key: "fp3" },
] };

// Canvas sizes: cards/invitations 600×840 (5×7"), envelopes 760×540 (C6-ish 7.25×5.2"),
// albums 600×600 (8×8"), notebooks 600×840 (A5).
export const PRODUCTS: Product[] = [
  // ---- cards ----
  {
    id: "photo-card", name: "Photo Greeting Card", cat: "cards", price: 6, w: 600, h: 840, printInches: 5, color: "Cream",
    blurb: "A folded 5×7\" card with your favourite photo on the front.", pair: { id: "addressed-envelope", kind: "outside" },
    designs: [
      { name: "Framed", photo: { x: 50, y: 50, w: 500, h: 560 }, texts: [title(700, "Season's greetings", 52), kicker(770, "LOVE FROM THE PARKERS")] },
      { name: "Full bleed", photo: { x: 0, y: 0, w: 600, h: 660 }, texts: [title(740, "Hello from us", 52), kicker(795, "SUMMER 2027")] },
    ],
  },
  {
    id: "birthday-card", name: "Birthday Card", cat: "cards", price: 6, w: 600, h: 840, printInches: 5, color: "Blush",
    blurb: "Big wishes in beautiful type, with or without a photo.", pair: { id: "addressed-envelope", kind: "outside" },
    designs: [
      { name: "Classic", texts: [kicker(330, "WISHING YOU A"), title(430, "Happy Birthday", 76), sub(520, "Love, Sam")] },
      { name: "With photo", photo: { x: 100, y: 90, w: 400, h: 400 }, texts: [title(600, "Happy Birthday", 60), sub(670, "Love, Sam")] },
    ],
  },
  {
    id: "thank-you-card", name: "Thank You Card", cat: "cards", price: 6, w: 600, h: 840, printInches: 5, color: "Sage",
    blurb: "Say thank you properly, on thick premium card.", pair: { id: "addressed-envelope", kind: "outside" },
    designs: [
      { name: "Simple", texts: [title(420, "Thank you", 90), kicker(500, "FOR EVERYTHING")] },
      { name: "Photo top", photo: { x: 0, y: 0, w: 600, h: 480 }, texts: [title(600, "Thank you", 72), kicker(670, "WITH LOVE")] },
    ],
  },

  // ---- envelopes ----
  {
    id: "addressed-envelope", name: "Printed Envelope", cat: "envelopes", price: 2, w: 760, h: 540, printInches: 7.25, color: "Cream",
    blurb: "Ready to post: your guest's address on the front, your return address on the back flap. Fits our 5×7\" cards.", pair: { id: "letter-paper", kind: "inside" },
    designs: [
      { name: "Classic", texts: recipient(), stamp: STAMP, back: back(false) },
      { name: "Monogram flap", texts: recipient(), stamp: STAMP, back: back(true) },
    ],
  },
  {
    id: "photo-envelope", name: "Photo Envelope", cat: "envelopes", price: 3, w: 760, h: 540, printInches: 7.25, color: "Sand",
    blurb: "A photo on the front, the address beside it, and your return address on the back.", pair: { id: "letter-paper", kind: "inside" },
    designs: [
      { name: "Side photo", photo: { x: 0, y: 0, w: 300, h: 540 }, texts: recipient(530, 260, 40), stamp: STAMP, back: back(false) },
      { name: "Banner photo", photo: { x: 0, y: 0, w: 760, h: 250 }, texts: recipient(undefined, 340, 44), stamp: STAMP, back: back(true) },
    ],
  },

  {
    id: "letter-paper", name: "Letter Paper", cat: "envelopes", price: 1, w: 600, h: 840, printInches: 5, color: "Cream",
    blurb: "The paper inside the envelope: a personal letter, a photo letter or a details card. 5×7\", fits our envelopes.",
    pair: { id: "addressed-envelope", kind: "outside" },
    designs: [
      { name: "Letter", texts: [greeting(170, "Dear Ada,"), body(240, 16, LETTER), signoff(740, "With love, Charles")] },
      { name: "Photo letter", photo: { x: 60, y: 60, w: 480, h: 300 }, texts: [greeting(440, "Dear Ada,"), body(495, 8, LETTER), signoff(780, "Love, Charles")] },
      { name: "Details card", texts: [kicker(150, "THE DETAILS"), body(230, 14, "Ceremony at 2pm\nReception and dinner from 5pm\n\nThe Old Mill, Oxford\nParking on site\n\nDress code: garden party", "center"), { ...kicker(740, "PLEASE REPLY BY 1 MAY"), key: "rsvp", label: "Reply by" }] },
    ],
  },

  // ---- invitations ----
  {
    id: "invitation-brochure", name: "Invitation Brochure", cat: "invitations", price: 4, w: 600, h: 840, printInches: 5, color: "Cream",
    blurb: "A folded invitation for weddings and big days. Design the cover here.", pair: { id: "addressed-envelope", kind: "outside" },
    designs: [
      { name: "Typographic", texts: [kicker(250, "TOGETHER WITH THEIR FAMILIES"), title(370, "Ada & Charles", 66), sub(450, "Saturday 12 June 2027"), { ...sub(500, "The Old Mill, Oxford"), key: "venue", label: "Venue" }] },
      { name: "Photo", photo: { x: 75, y: 70, w: 450, h: 430 }, texts: [title(600, "Ada & Charles", 58), sub(665, "12 · 06 · 2027"), kicker(725, "SAVE THE DATE")] },
      { name: "Party", texts: [kicker(240, "YOU'RE INVITED"), title(360, "Sam turns 30", 70), sub(440, "Friday 3 September, 7pm"), { ...sub(490, "The Garden Room"), key: "venue", label: "Venue" }] },
    ],
  },

  // ---- albums ----
  {
    id: "photo-album", name: "Photo Album", cat: "albums", price: 45, w: 600, h: 600, printInches: 8, color: "Ink",
    blurb: "An 8×8\" hardback album. Design the cover and the first page, then choose the layout of the inside pages.",
    book: "album",
    designs: [
      { name: "Photo cover", photo: { x: 0, y: 0, w: 600, h: 600 }, texts: [title(520, "Our year", 56)], back: albumFirst },
      { name: "Window", photo: { x: 130, y: 90, w: 340, h: 300 }, texts: [title(470, "Our wedding", 50), kicker(530, "12 · 06 · 2027")], back: albumFirst },
      { name: "Linen title", texts: [title(290, "Family", 96), kicker(360, "2020 – 2027")], back: albumFirst },
    ],
  },

  // ---- notebooks ----
  {
    id: "classic-notebook", name: "Classic Notebook", cat: "notebooks", price: 24, w: 600, h: 840, printInches: 5.8, color: "Navy",
    blurb: "An A5 lay-flat notebook. Design the cover and the first page, then pick lined, dotted, grid, plain or planner pages.",
    book: "notebook",
    designs: [
      { name: "Name", texts: [title(420, "Ada Lovelace", 60), kicker(480, "NOTES & IDEAS")], back: notebookFirst },
      { name: "Monogram", texts: [{ ...title(420, "AL", 150), max: 3 }, kicker(520, "ADA LOVELACE")], back: notebookFirst },
    ],
  },
  {
    id: "photo-notebook", name: "Photo Notebook", cat: "notebooks", price: 28, w: 600, h: 840, printInches: 5.8, color: "Ink",
    blurb: "An A5 notebook with your photo on the cover. Design the first page too, and choose the inside pages.",
    book: "notebook",
    designs: [
      { name: "Window", photo: { x: 110, y: 120, w: 380, h: 460 }, texts: [title(670, "Travel journal", 48), kicker(730, "2027")], back: notebookFirst },
      { name: "Cover", photo: { x: 0, y: 0, w: 600, h: 840 }, texts: [title(780, "Our adventures", 48)], back: notebookFirst },
    ],
  },
];

export const CATEGORIES = [...new Set(PRODUCTS.map((p) => p.cat))];

// Localised copies are built once per (lang, product) so React effects see stable objects.
// Server-side checks (prices, design names) always use the English originals: getProduct(id).
const localised = new Map<string, Product>();

export function getProduct(id: string, lang: Locale = "en"): Product | undefined {
  const base = PRODUCTS.find((p) => p.id === id);
  if (!base || lang === "en") return base;
  const key = `${lang}:${id}`;
  if (!localised.has(key)) {
    const t = PRODUCTS_MN[id];
    const tx = (i: number) => (s: TextSlot): TextSlot =>
      ({ ...s, label: LABELS_MN[s.label] ?? s.label, value: t?.texts[`${i}:${s.key}`] ?? s.value });
    localised.set(key, {
      ...base,
      name: t?.name ?? base.name,
      blurb: t?.blurb ?? base.blurb,
      designs: base.designs.map((d, i) => ({
        ...d,
        name: t?.designs[i] ?? d.name,
        texts: d.texts.map(tx(i)),
        back: d.back && { ...d.back, texts: d.back.texts.map(tx(i)) },
      })),
    });
  }
  return localised.get(key);
}

export const productsFor = (lang: Locale) => PRODUCTS.map((p) => getProduct(p.id, lang)!);

// Display names for a stored bag/order line (stored with English canonical names).
export function lineLabel(line: { productId: string; name: string; design: string; inside?: InsideRef | null }, lang: Locale) {
  const base = getProduct(line.productId);
  const loc = getProduct(line.productId, lang);
  const i = base?.designs.findIndex((d) => d.name === line.design) ?? -1;
  const design = (i >= 0 && loc?.designs[i].name) || line.design;
  const inside = line.inside && (lang === "mn" ? line.inside.name_mn : line.inside.name);
  return { name: loc?.name ?? line.name, design: inside ? `${design} · ${inside}` : design, available: !!base };
}
