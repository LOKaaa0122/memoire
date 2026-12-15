import { COLORS, DARK, PAGE, type InsideDesign, type Product, type Rect, type Side } from "./products";

export type DesignState = {
  color: string;
  texts: Record<string, string>;
  img?: HTMLImageElement | null;
  zoom?: number; // 1 = cover-fit
  pan?: { x: number; y: number }; // design units from centre
  labels?: { yourPhoto: string; stamp: string }; // localised placeholder/guide text
};

// Where the image lands inside the slot: cover-fit × zoom, pan clamped so the slot is never empty.
export function placeImage(slot: Rect, img: HTMLImageElement, zoom = 1, pan = { x: 0, y: 0 }) {
  const scale = Math.max(slot.w / img.naturalWidth, slot.h / img.naturalHeight) * zoom;
  const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  const mx = (w - slot.w) / 2, my = (h - slot.h) / 2;
  const x = Math.min(mx, Math.max(-mx, pan.x)), y = Math.min(my, Math.max(-my, pan.y));
  return { pan: { x, y }, dx: slot.x - mx + x, dy: slot.y - my + y, w, h };
}

export const fontVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "serif";

// guides: editor-only overlays (stamp box, flap fold). Never on for print files.
export function drawDesign(ctx: CanvasRenderingContext2D, p: Product, d: Side, s: DesignState, guides = false) {
  const ink = !d.paper && DARK.has(s.color) ? "#f3ede4" : "#1d1d1b";
  ctx.clearRect(0, 0, p.w, p.h);
  ctx.fillStyle = d.paper ?? COLORS[s.color];
  ctx.fillRect(0, 0, p.w, p.h);

  if (d.photo) {
    const r = d.photo;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    if (s.img) {
      const { dx, dy, w, h } = placeImage(r, s.img, s.zoom, s.pan);
      ctx.drawImage(s.img, dx, dy, w, h);
    } else {
      ctx.fillStyle = DARK.has(s.color) ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.6;
      ctx.font = `20px ${fontVar("--font-sans")}`;
      ctx.textAlign = "center";
      ctx.fillText(s.labels?.yourPhoto ?? "＋ Your photo", r.x + r.w / 2, r.y + r.h / 2);
    }
    ctx.restore();
  }

  const serif = fontVar("--font-serif"), sans = fontVar("--font-sans");
  ctx.textAlign = "center";
  for (const t of d.texts) {
    // white text over a full-bleed photo, ink elsewhere
    const cx = t.x ?? p.w / 2;
    const ph = d.photo;
    const onPhoto = s.img && ph && t.y > ph.y && t.y < ph.y + ph.h && cx > ph.x && cx < ph.x + ph.w;
    ctx.fillStyle = onPhoto ? "#fff" : ink;
    ctx.font = `${t.italic ? "italic " : ""}${t.size}px ${t.font === "serif" ? serif : sans}`;
    ctx.letterSpacing = t.font === "sans" ? "4px" : "0px";
    ctx.textAlign = t.align ?? "center";
    const value = s.texts[t.key] ?? t.value;
    if (t.lines && t.lines > 1) {
      const lh = t.size * 1.45;
      wrap(ctx, value, t.w ?? p.w * 0.8).slice(0, t.lines).forEach((ln, i) => ctx.fillText(ln, cx, t.y + i * lh));
    } else {
      ctx.fillText(value, cx, t.y, t.align === "left" ? p.w - cx * 2 : Math.min(cx, p.w - cx) * 2 * 0.86);
    }
  }
  ctx.textAlign = "center";
  ctx.letterSpacing = "0px";

  if (guides) drawGuides(ctx, p, d, ink, s.labels?.stamp ?? "STAMP");
}

function drawGuides(ctx: CanvasRenderingContext2D, p: Product, d: Side, ink: string, stamp: string) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  if (d.flap) {
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(p.w / 2, d.flap); ctx.lineTo(p.w, 0);
    ctx.stroke();
  }
  if (d.stamp) {
    const r = d.stamp;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.font = `13px ${fontVar("--font-sans")}`;
    ctx.letterSpacing = "3px";
    ctx.textAlign = "center";
    ctx.fillText(stamp, r.x + r.w / 2, r.y + r.h / 2 + 5);
  }
  ctx.restore();
}

// Greedy word wrap; honours the user's own line breaks. Over-long words are left to overflow.
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

// Canvas text needs the web fonts loaded first.
export const fontsReady = () =>
  Promise.all([
    document.fonts.load(`italic 40px ${fontVar("--font-serif")}`, "AaБбӨөҮү"),
    document.fonts.load(`40px ${fontVar("--font-serif")}`, "AaБбӨөҮү"),
    document.fonts.load(`20px ${fontVar("--font-sans")}`, "AaБбӨөҮү"),
  ]).catch(() => {});

// A premade inside-page design (lib/products.ts InsideItem). Read-only for customers.
export function drawInside(ctx: CanvasRenderingContext2D, p: Product, spec: InsideDesign["spec"], lang: string, photoLabel = "＋ photo") {
  ctx.save();
  ctx.clearRect(0, 0, p.w, p.h);
  ctx.fillStyle = PAGE;
  ctx.fillRect(0, 0, p.w, p.h);
  const seg = (x0: number, y0: number, x1: number, y1: number) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  for (const it of spec.items) {
    ctx.strokeStyle = ctx.fillStyle = ("color" in it && it.color) || "#d9d1c4";
    ctx.lineWidth = ("w" in it && typeof it.w === "number" && it.t !== "rect" && it.t !== "photo" && it.w) || 1.2;
    if (it.t === "lines") for (let y = it.y0; y <= it.y1; y += it.gap) seg(it.x0, y, it.x1, y);
    if (it.t === "grid") {
      for (let y = it.y0; y <= it.y1 + 0.1; y += it.gap) seg(it.x0, y, it.x1, y);
      for (let x = it.x0; x <= it.x1 + 0.1; x += it.gap) seg(x, it.y0, x, it.y1);
    }
    if (it.t === "dots") for (let y = it.y0; y <= it.y1; y += it.gap) for (let x = it.x0; x <= it.x1; x += it.gap) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
    if (it.t === "line") seg(it.x0, it.y0, it.x1, it.y1);
    if (it.t === "rect" || it.t === "circle") {
      ctx.beginPath();
      if (it.t === "rect") ctx.roundRect(it.x, it.y, it.w, it.h, it.r ?? 0); else ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
      if (it.stroke !== null && (it.stroke || !it.fill)) { ctx.strokeStyle = it.stroke ?? "#d9d1c4"; ctx.stroke(); }
    }
    if (it.t === "photo") {
      ctx.fillStyle = "#ece5d9"; ctx.fillRect(it.x, it.y, it.w, it.h);
      ctx.fillStyle = "#a8a29e"; ctx.font = `16px ${fontVar("--font-sans")}`; ctx.textAlign = "center";
      ctx.fillText(photoLabel, it.x + it.w / 2, it.y + it.h / 2 + 5);
    }
    if (it.t === "text") {
      ctx.fillStyle = it.color; ctx.textAlign = it.align ?? "left"; ctx.letterSpacing = `${it.spacing ?? 0}px`;
      ctx.font = `${it.italic ? "italic " : ""}${it.size}px ${fontVar(it.font === "serif" ? "--font-serif" : "--font-sans")}`;
      ctx.fillText(typeof it.text === "string" ? it.text : lang === "mn" ? it.text.mn : it.text.en, it.x, it.y);
      ctx.letterSpacing = "0px";
    }
  }
  ctx.restore();
}
