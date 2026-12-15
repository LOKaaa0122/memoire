import { fontVar, wrap } from "./render";
import { SHAPES, shapePath } from "./shapes";

// Free elements the customer adds on top of a template (Canva-style). Design px, centre-based.
export type Layer = {
  id: string; side: "front" | "back";
  kind: "text" | "shape" | "rect" | "ellipse" | "image"; // rect/ellipse: older saved designs
  x: number; y: number; w: number; h: number; rot: number; // h is ignored for text (auto height)
  color: string; opacity: number;
  text?: string; font?: string; size?: number; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right";
  src?: string; // photos/<uuid>.jpg once uploaded
  spacing?: number; lh?: number; // letter spacing px, line height × size (template texts keep their look)
  from?: string; // template text key this element was made from
  shape?: string; // lib/shapes id: the shape of a "shape" layer, or the frame an image is cropped to
  stroke?: number; // line width for outline shapes
  locked?: boolean;
};

/** Font family for a font id; the caller passes the editor's FONTS table so this file stays font-free. */
export type Families = Record<string, { family: string | null; cssVar?: string; vertical?: boolean }>;
const familyOf = (fams: Families, id = "serif") => { const f = fams[id] ?? fams.serif; return f.family ?? fontVar(f.cssVar!); };
export const fontOf = (l: Layer, fams: Families) =>
  `${l.italic ? "italic " : ""}${l.bold ? "700 " : ""}${l.size ?? 40}px ${familyOf(fams, l.font)}`;

const LH = 1.25;
function textLines(ctx: CanvasRenderingContext2D, l: Layer, fams: Families) {
  ctx.font = fontOf(l, fams);
  ctx.letterSpacing = `${l.spacing ?? 0}px`;
  return wrap(ctx, l.text ?? "", l.w);
}

/** Box size actually drawn (text height follows its wrapped lines). */
export function boxOf(ctx: CanvasRenderingContext2D, l: Layer, fams: Families) {
  return l.kind === "text" ? { w: l.w, h: Math.max(1, textLines(ctx, l, fams).length) * (l.size ?? 40) * (l.lh ?? LH) } : { w: l.w, h: l.h };
}

export function drawLayers(ctx: CanvasRenderingContext2D, layers: Layer[], imgs: Record<string, HTMLImageElement>, fams: Families) {
  for (const l of layers) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate((l.rot * Math.PI) / 180);
    ctx.globalAlpha = l.opacity;
    ctx.fillStyle = l.color;
    if (l.kind === "rect") ctx.fillRect(-l.w / 2, -l.h / 2, l.w, l.h);
    else if (l.kind === "ellipse") { ctx.beginPath(); ctx.ellipse(0, 0, l.w / 2, l.h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (l.kind === "shape") {
      const path = shapePath(l.shape ?? "square", l.w, l.h);
      if (SHAPES[l.shape ?? ""]?.stroke) {
        ctx.strokeStyle = l.color; ctx.lineWidth = l.stroke ?? 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.stroke(path);
      } else ctx.fill(path);
    } else if (l.kind === "image" && imgs[l.id]) {
      const im = imgs[l.id];
      if (l.shape) { // framed: crop to the shape, image cover-fits the box
        ctx.clip(shapePath(l.shape, l.w, l.h));
        const k = Math.max(l.w / im.naturalWidth, l.h / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        ctx.drawImage(im, -w / 2, -h / 2, w, h);
      } else ctx.drawImage(im, -l.w / 2, -l.h / 2, l.w, l.h);
    }
    else if (l.kind === "text") {
      // Vertical scripts (traditional Mongolian) are drawn rotated 90°, so columns must run left → right: reverse the lines.
      const lines = fams[l.font ?? ""]?.vertical ? textLines(ctx, l, fams).reverse() : textLines(ctx, l, fams), lh = (l.size ?? 40) * (l.lh ?? LH), align = l.align ?? "center";
      const x = align === "left" ? -l.w / 2 : align === "right" ? l.w / 2 : 0;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      lines.forEach((ln, i) => ctx.fillText(ln, x, -(lines.length * lh) / 2 + lh * (i + 0.5)));
    }
    ctx.restore();
  }
}

/** Point in the layer's own (unrotated, centre-origin) coordinates. */
export function toLocal(l: Layer, px: number, py: number) {
  const a = (-l.rot * Math.PI) / 180, dx = px - l.x, dy = py - l.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}

export const PAD = 6; // selection box padding, design px
export const ROT_GAP = 34; // rotate handle distance above the box

/** Editor-only selection frame with a resize handle (bottom-right) and a rotate handle (top). hs = handle size in design px. */
export function drawSelection(ctx: CanvasRenderingContext2D, l: Layer, box: { w: number; h: number }, hs: number) {
  const w = box.w / 2 + PAD, h = box.h / 2 + PAD;
  if (l.locked) return drawOutline(ctx, l, box, hs / 7, "#a16207");
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate((l.rot * Math.PI) / 180);
  ctx.strokeStyle = "#a16207";
  ctx.fillStyle = "#fff";
  ctx.lineWidth = hs / 6;
  ctx.setLineDash([]);
  ctx.strokeRect(-w, -h, w * 2, h * 2);
  ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, -h - ROT_GAP); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -h - ROT_GAP, hs / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillRect(w - hs / 2, h - hs / 2, hs, hs); ctx.strokeRect(w - hs / 2, h - hs / 2, hs, hs);
  ctx.restore();
}

/** Thin frame (hover, locked selection). */
export function drawOutline(ctx: CanvasRenderingContext2D, l: Layer, box: { w: number; h: number }, lw: number, color = "#7c3aed") {
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate((l.rot * Math.PI) / 180);
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash([]);
  ctx.strokeRect(-box.w / 2 - PAD, -box.h / 2 - PAD, box.w + PAD * 2, box.h + PAD * 2);
  ctx.restore();
}

/** Which part of a selected layer a point is on. */
export function hitHandle(l: Layer, box: { w: number; h: number }, px: number, py: number, hs: number) {
  const p = toLocal(l, px, py), w = box.w / 2 + PAD, h = box.h / 2 + PAD, r = hs;
  if (Math.hypot(p.x - w, p.y - h) < r) return "resize";
  if (Math.hypot(p.x, p.y + h + ROT_GAP) < r) return "rotate";
  return null;
}

export const inside = (l: Layer, box: { w: number; h: number }, px: number, py: number) => {
  const p = toLocal(l, px, py);
  return Math.abs(p.x) <= box.w / 2 + PAD && Math.abs(p.y) <= box.h / 2 + PAD;
};

const num = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e5;
/** Server-side shape check for stored layers. */
export function validLayers(v: unknown, photoPath: RegExp) {
  if (v === undefined) return true;
  if (!Array.isArray(v) || v.length > 40 || JSON.stringify(v).length > 40_000) return false;
  return v.every((l: Layer) =>
    l && typeof l.id === "string" && l.id.length <= 40 && (l.side === "front" || l.side === "back")
    && ["text", "shape", "rect", "ellipse", "image"].includes(l.kind)
    && (l.shape === undefined || (typeof l.shape === "string" && l.shape in SHAPES)) && (l.stroke === undefined || num(l.stroke))
    && [l.x, l.y, l.w, l.h, l.rot, l.opacity].every(num) && typeof l.color === "string" && l.color.length <= 20
    && (l.text === undefined || (typeof l.text === "string" && l.text.length <= 600))
    && (l.kind !== "image" || (typeof l.src === "string" && photoPath.test(l.src) && l.src.startsWith("photos/"))));
}
