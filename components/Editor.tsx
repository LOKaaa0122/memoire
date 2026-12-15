"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import DesignCanvas from "./DesignCanvas";
import LanguageSwitch from "./LanguageSwitch";
import BagCount from "./BagCount";
import { useI18n } from "./I18n";
import { fmt } from "@/lib/i18n";
import { COLORS, DARK, getProduct, type InsideDesign, type Product, type TextSlot } from "@/lib/products";
import { FONTS, FONT_GROUPS } from "@/lib/fonts";
import { SHAPES } from "@/lib/shapes";
import { PAD, boxOf, drawLayers, drawOutline, drawSelection, fontOf, hitHandle, inside, toLocal, type Layer } from "@/lib/layers";
import { drawDesign, drawInside, fontVar, fontsReady, placeImage, wrap } from "@/lib/render";
import { setBag, useBag, type SavedDesign } from "@/lib/bag";
import { getDesign, saveDesign } from "@/lib/actions";
import { canvasToJpeg, fileUrl, loadImage, shrink, uploadJpeg } from "@/lib/upload";

const MAX_MB = 20;
type Tab = "design" | "pages" | "text" | "elements" | "uploads" | "colour";
const TABS: [Tab, "layout" | "book" | "type" | "shapes" | "image" | "palette"][] = [
  ["design", "layout"], ["pages", "book"], ["text", "type"], ["elements", "shapes"], ["uploads", "image"], ["colour", "palette"]];
const PALETTE = [...new Set(["#1d1d1b", "#ffffff", "#a16207", "#b42318", "#db2777", "#7c3aed", "#2563eb", "#15803d", ...Object.values(COLORS)].map((h) => h.toLowerCase()))];
// One-click styled text (Canva "font combinations"); the Mongolian script one stands upright.
const COMBOS = [
  { font: "pacifico", size: 56, en: "Happy Birthday!", mn: "Төрсөн өдрийн мэнд!" },
  { font: "vibes", size: 64, en: "Thank you", mn: "Баярлалаа" },
  { font: "oswald", size: 44, spacing: 6, en: "SAVE THE DATE", mn: "ТЭМДЭГЛЭЭРЭЙ" },
  { font: "lobster", size: 52, en: "With love", mn: "Хайртай" },
  { font: "bubbles", size: 50, en: "Party time", mn: "Үдэшлэг" },
  { font: "caveat", size: 50, en: "you're the best", mn: "чи хамгийн шилдэг" },
  { font: "yeseva", size: 48, en: "Congratulations", mn: "Баяр хүргэе" },
  { font: "mongol", size: 44, en: "ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ", mn: "ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ" },
];

// One shared off-screen context for text measuring (no ref reads during render).
let mctx: CanvasRenderingContext2D | null = null;
const measure = () => (mctx ??= document.createElement("canvas").getContext("2d")!);
const boxFor = (l: Layer) => boxOf(measure(), l, FONTS);
const isShape = (l: Layer) => l.kind === "shape" || l.kind === "rect" || l.kind === "ellipse";

type Snap = { designIdx: number; insideIdx: number; color: string; texts: Record<string, string>; layers: Layer[]; img: HTMLImageElement | null; photoPath: string | null; zoom: number; pan: { x: number; y: number } };
type Act = { mode: "pan"; x: number; y: number }
  | { mode: "move" | "resize" | "rotate"; id: string; start: Layer; px: number; py: number; moved?: boolean; wasSelected?: boolean };

// price comes from the server (admin can override the catalogue price)
export default function Editor({ productId, price, insides }: { productId: string; price: number; insides: InsideDesign[] }) {
  const { lang, t, href } = useI18n();
  const e_ = t.editor;
  const base = getProduct(productId)!; // English original: canonical design names for orders
  const p = getProduct(productId, lang)!;
  const router = useRouter();
  const bag = useBag();
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const elFile = useRef<HTMLInputElement>(null);
  const act = useRef<Act | null>(null);
  const clip = useRef<Layer | null>(null);
  const pendingFrame = useRef<string | null>(null);
  const uploadSeq = useRef(0); // ignore results of superseded uploads

  const [designIdx, setDesignIdx] = useState(0);
  const [insideIdx, setInsideIdx] = useState(0); // books: index into insides (premade, not editable)
  const [color, setColor] = useState(p.color);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [photoPath, setPhotoPath] = useState<string | null>(null); // Blob pathname once uploaded
  const [layers, setLayers] = useState<Layer[]>([]); // customer's own elements, drawn over the template
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement>>({}); // image layers by layer id
  const [sessionUploads, setSessionUploads] = useState<string[]>([]);

  const [face, setFace] = useState<"front" | "back" | "inside">("front");
  const [tab, setTab] = useState<Tab | null>("design");
  const [sheet, setSheet] = useState(false); // mobile: panel is a bottom sheet, closed until a tab is tapped
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // text layer being typed into on the canvas
  const [pop, setPop] = useState<{ id: string; x: number } | null>(null);
  const [cursor, setCursor] = useState("default");
  const [guides, setGuides] = useState<{ xs: number[]; ys: number[] }>({ xs: [], ys: [] });
  const [disp, setDisp] = useState(1); // screen px per design px
  const [fontTick, setFontTick] = useState(0);
  const [dragTick, setDragTick] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [layerUploads, setLayerUploads] = useState(0);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); // bag item being edited
  const [savedId, setSavedId] = useState<string | null>(null); // saved design (account) being edited
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "signin"; text: string } | null>(null);
  const err = (text: string) => setNotice({ kind: "error", text });

  const d = p.designs[designIdx];
  const showBack = face === "back" && !!d.back; // falls back to front for one-sided designs
  const shown = showBack ? d.back! : d;
  const side = showBack ? "back" : "front";
  const book = insides.length > 0;
  const showInside = face === "inside" && book; // read-only preview of the inside pages
  const tabs = TABS.filter(([id]) => id !== "pages" || book);
  const ink = !shown.paper && DARK.has(color) ? "#f3ede4" : "#1d1d1b";
  const mine = layers.filter((l) => l.side === side);
  const cur = mine.find((l) => l.id === sel);
  const update = (id: string, patch: Partial<Layer>) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  // ---- drawing ----
  useEffect(() => { fontsReady().then(() => setFontTick((n) => n + 1)); }, []);
  useEffect(() => {
    const c = canvas.current!;
    const ro = new ResizeObserver(() => setDisp(c.clientWidth / p.w || 1));
    ro.observe(c);
    return () => ro.disconnect();
  }, [p.w]);

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    if (showInside) return drawInside(ctx, p, insides[insideIdx].spec, lang, e_.photoSlot);
    drawDesign(ctx, p, shown, { color, texts, img, zoom, pan, labels: e_ }, true);
    const visible = layers.filter((l) => l.side === side);
    drawLayers(ctx, visible.filter((l) => l.id !== editing), imgs, FONTS);
    const k = 1 / disp; // design px per screen px
    ctx.save();
    ctx.strokeStyle = "#db2777"; ctx.lineWidth = k;
    for (const x of guides.xs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, p.h); ctx.stroke(); }
    for (const y of guides.ys) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(p.w, y); ctx.stroke(); }
    ctx.restore();
    const hv = visible.find((l) => l.id === hover && l.id !== sel);
    if (hv) drawOutline(ctx, hv, boxFor(hv), 1.5 * k);
    const s = visible.find((l) => l.id === sel);
    if (s && s.id !== editing) drawSelection(ctx, s, boxFor(s), 14 * k);
  }, [p, shown, side, color, texts, img, zoom, pan, fontTick, e_, layers, imgs, sel, hover, editing, guides, disp, showInside, insideIdx, insides, lang]);

  // Custom text may use fonts that haven't downloaded yet: load them, then redraw.
  useEffect(() => {
    const need = [...new Set(layers.filter((l) => l.kind === "text").map((l) => fontOf(l, FONTS)))];
    Promise.all(need.map((f) => document.fonts.load(f, "AaБбӨөҮү"))).then((r) => r.some((x) => x.length) && setFontTick((n) => n + 1)).catch(() => {});
  }, [layers]);

  // ---- undo / redo: snapshots, committed after 300 ms of quiet and never mid-drag ----
  const snap = useMemo<Snap>(() => ({ designIdx, insideIdx, color, texts, layers, img, photoPath, zoom, pan }), [designIdx, insideIdx, color, texts, layers, img, photoPath, zoom, pan]);
  const hist = useRef<{ past: Snap[]; future: Snap[]; last: Snap | null; skip: boolean }>({ past: [], future: [], last: null, skip: false });
  useEffect(() => {
    const h = hist.current;
    if (h.skip || !h.last) { h.skip = false; h.last = snap; return; }
    if (act.current || h.last === snap) return;
    const id = setTimeout(() => {
      h.past.push(h.last!);
      if (h.past.length > 100) h.past.shift();
      h.future = []; h.last = snap;
      setCanUndo(true); setCanRedo(false);
    }, 300);
    return () => clearTimeout(id);
  }, [snap, dragTick]);
  function apply(s: Snap) {
    hist.current.skip = true;
    setDesignIdx(s.designIdx); setInsideIdx(s.insideIdx); setColor(s.color); setTexts(s.texts); setLayers(s.layers);
    setImg(s.img); setPhotoPath(s.photoPath); setZoom(s.zoom); setPan(s.pan);
    setEditing(null);
  }
  function undo() {
    const h = hist.current;
    const target = h.last && h.last !== snap ? h.last : h.past.pop(); // an uncommitted change undoes first
    if (!target) return;
    h.future.push(snap); apply(target);
    setCanUndo(h.past.length > 0); setCanRedo(true);
  }
  function redo() {
    const h = hist.current, next = h.future.pop();
    if (!next) return;
    h.past.push(snap); apply(next);
    setCanUndo(true); setCanRedo(h.future.length > 0);
  }

  // ---- restore a saved design or bag item ----
  function restore(s: SavedDesign) {
    hist.current.skip = true;
    setDesignIdx(s.design); setInsideIdx(Math.max(0, insides.findIndex((x) => x.id === s.inside))); setColor(s.color); setTexts(s.texts);
    setLayers(s.layers ?? []);
    for (const l of s.layers ?? []) if (l.src) loadImage(fileUrl(l.src)).then((im) => setImgs((m) => ({ ...m, [l.id]: im }))).catch(() => err(e_.errSavedPhoto));
    if (s.photo) {
      const path = s.photo;
      loadImage(fileUrl(path))
        .then((image) => { hist.current.skip = true; setImg(image); setPhotoPath(path); setZoom(s.zoom); setPan(s.pan); })
        .catch(() => err(e_.errSavedPhoto));
    }
  }

  // Reopen: /product/<id>?item=<bag item id>  or  ?design=<saved design id>
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    const q = new URLSearchParams(location.search);
    const designId = q.get("design");
    if (designId) {
      restored.current = true;
      getDesign(designId).then((r) => {
        if (r.ok && r.data.productId === p.id) { setSavedId(designId); restore(r.data.state); }
        else if (!r.ok && r.error === "signin") router.push(href(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`));
      });
      return;
    }
    const item = bag.find((i) => i.id === q.get("item") && i.productId === p.id);
    if (!item?.state) return;
    restored.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage, which only exists after hydration
    setEditingId(item.id);
    restore(item.state);
  }, [bag, p.id]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once, when the bag has loaded

  // ---- template photo ----
  async function loadFile(file?: File) {
    if (!file) return;
    setNotice(null);
    if (!file.type.startsWith("image/")) return err(e_.errImageType);
    if (file.size > MAX_MB * 1024 * 1024) return err(fmt(e_.errImageSize, { mb: MAX_MB }));
    const seq = ++uploadSeq.current;
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      setImg(image); setZoom(1); setPan({ x: 0, y: 0 }); setPhotoPath(null);
      setUploading(true);
      const path = await uploadJpeg("photos", await shrink(image));
      if (seq === uploadSeq.current) { setPhotoPath(path); setSessionUploads((u) => [...u, path]); }
    } catch {
      if (seq === uploadSeq.current) { setImg(null); err(e_.errUpload); }
    } finally {
      URL.revokeObjectURL(url);
      if (seq === uploadSeq.current) setUploading(false);
    }
  }
  function removePhoto() {
    uploadSeq.current++;
    setImg(null); setPhotoPath(null); setUploading(false);
  }

  // ---- elements ----
  function addLayer(kind: Layer["kind"], extra: Partial<Layer> = {}) {
    const l: Layer = { id: crypto.randomUUID(), side, kind, x: p.w / 2, y: p.h / 2, w: 160, h: 160, rot: 0, color: ink, opacity: 1, ...extra };
    setLayers((ls) => [...ls, l]);
    setSel(l.id);
    return l;
  }
  function addText(extra: Partial<Layer>) {
    const vertical = FONTS[extra.font ?? ""]?.vertical;
    const l = addLayer("text", { font: "serif", size: 40, align: "center", rot: vertical ? 90 : 0, ...extra });
    fitText(l);
    setEditing(l.id); // type straight away, like Canva
  }
  function addShape(id: string) {
    const s = SHAPES[id];
    if (id === "line" || id === "wave") return addLayer("shape", { shape: id, w: Math.round(p.w * 0.5), h: id === "line" ? 12 : 40, stroke: 4 });
    addLayer("shape", { shape: id, color: s.stroke ? ink : "#a16207", stroke: s.stroke ? 4 : undefined, w: 180, h: id === "arrow" || id === "bubble" ? 150 : 180 });
  }
  // Fit a one-line text's box to its words (shrinking the type if it's wider than the card), once its font is loaded.
  function fitText(l: Layer) {
    const text = l.text ?? "";
    if (text.includes("\n")) return;
    document.fonts.load(fontOf(l, FONTS), text).then(() => {
      const ctx = measure();
      ctx.font = fontOf(l, FONTS);
      ctx.letterSpacing = `${l.spacing ?? 0}px`;
      const need = ctx.measureText(text).width + 12, max = p.w * 0.92;
      ctx.letterSpacing = "0px";
      update(l.id, need <= max ? { w: Math.round(need) } : { w: Math.round(max), size: Math.max(8, Math.floor(((l.size ?? 40) * max) / need)) });
    }).catch(() => {});
  }
  // Vertical scripts stand upright (90°); leaving one lays the text flat again.
  function pickFont(l: Layer, font: string) {
    const was = FONTS[l.font ?? ""]?.vertical, now = FONTS[font]?.vertical;
    const patch: Partial<Layer> = { font };
    if (now && !was) patch.rot = 90;
    if (was && !now) patch.rot = 0;
    update(l.id, patch);
    if (boxFor(l).h <= (l.size ?? 40) * (l.lh ?? 1.25) + 1) fitText({ ...l, ...patch }); // one-line text stays one line
  }
  // Turn a template text into a free element with the same look and position (every text is editable).
  function detach(t: TextSlot, which: "front" | "back") {
    const ctx = measure();
    const value = texts[t.key] ?? t.value, size = t.size, spacing = t.font === "sans" ? 4 : 0;
    ctx.font = `${t.italic ? "italic " : ""}${size}px ${fontVar(t.font === "serif" ? "--font-serif" : "--font-sans")}`;
    ctx.letterSpacing = `${spacing}px`;
    const multi = (t.lines ?? 1) > 1, lh = multi ? 1.45 : 1.25, cx = t.x ?? p.w / 2, align = t.align ?? "center";
    const w = multi ? t.w ?? p.w * 0.8 : Math.min(p.w, ctx.measureText(value).width + 12);
    const n = multi ? Math.min(t.lines!, wrap(ctx, value, w).length) : 1;
    ctx.letterSpacing = "0px";
    const ph = which === "front" ? d.photo : undefined; // backs never have a photo
    const onPhoto = img && ph && t.y > ph.y && t.y < ph.y + ph.h && cx > ph.x && cx < ph.x + ph.w;
    const l = addLayer("text", {
      side: which, from: t.key, text: value, font: t.font, size, italic: t.italic, align, spacing, lh, w: Math.round(w),
      x: Math.round(align === "left" ? cx + w / 2 : cx), y: Math.round(t.y - size * 0.32 + ((n - 1) * size * lh) / 2),
      color: onPhoto ? "#ffffff" : ink,
    });
    setTexts((x) => ({ ...x, [t.key]: "" }));
    setFace(which);
    return l;
  }
  // Template text under a point on the shown face (rough box around its baseline).
  function slotAt(x: number, y: number) {
    const ctx = measure();
    return shown.texts.find((t) => {
      const value = texts[t.key] ?? t.value;
      if (!value || layers.some((l) => l.from === t.key)) return false;
      ctx.font = `${t.italic ? "italic " : ""}${t.size}px ${fontVar(t.font === "serif" ? "--font-serif" : "--font-sans")}`;
      const multi = (t.lines ?? 1) > 1, w = multi ? t.w ?? p.w * 0.8 : ctx.measureText(value).width + (t.font === "sans" ? value.length * 4 : 0);
      const cx = t.x ?? p.w / 2, x0 = (t.align ?? "center") === "left" ? cx : cx - w / 2;
      const h = multi ? Math.min(t.lines!, wrap(ctx, value, w).length) * t.size * 1.45 : t.size * 1.2;
      return x >= x0 - 6 && x <= x0 + w + 6 && y >= t.y - t.size * 0.9 && y <= t.y - t.size * 0.9 + h + 8;
    });
  }
  function removeLayer(id: string) { setLayers((ls) => ls.filter((l) => l.id !== id)); setSel(null); setEditing(null); }
  function reorder(id: string, to: "up" | "down" | "top" | "bottom") {
    setLayers((ls) => {
      const i = ls.findIndex((l) => l.id === id), next = [...ls], [l] = next.splice(i, 1);
      const j = to === "top" ? next.length : to === "bottom" ? 0 : Math.max(0, Math.min(next.length, i + (to === "up" ? 1 : -1)));
      next.splice(j, 0, l);
      return next;
    });
  }
  function duplicate(l: Layer) {
    const copy = addLayer(l.kind, { ...l, id: crypto.randomUUID(), side, x: l.x + 20, y: l.y + 20, locked: false });
    if (imgs[l.id]) setImgs((m) => ({ ...m, [copy.id]: imgs[l.id] }));
  }
  // Align to the page using the rotated element's bounding box.
  function alignPage(l: Layer, how: "left" | "center" | "right" | "top" | "middle" | "bottom") {
    const b = boxFor(l), a = (l.rot * Math.PI) / 180;
    const hw = (Math.abs(b.w * Math.cos(a)) + Math.abs(b.h * Math.sin(a))) / 2, hh = (Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a))) / 2;
    const m = 24; // safe margin from the trim edge
    update(l.id, { left: { x: m + hw }, center: { x: p.w / 2 }, right: { x: p.w - m - hw }, top: { y: m + hh }, middle: { y: p.h / 2 }, bottom: { y: p.h - m - hh } }[how]);
  }

  async function addImageLayer(file?: File) {
    if (!file) return;
    setNotice(null);
    if (!file.type.startsWith("image/")) return err(e_.errImageType);
    if (file.size > MAX_MB * 1024 * 1024) return err(fmt(e_.errImageSize, { mb: MAX_MB }));
    const url = URL.createObjectURL(file);
    let id: string | null = null;
    try {
      const im = await loadImage(url);
      const frame = pendingFrame.current;
      pendingFrame.current = null;
      const w = Math.min(p.w * 0.5, 300), h = frame ? w : (w * im.naturalHeight) / im.naturalWidth;
      id = addLayer("image", { w, h, shape: frame ?? undefined }).id;
      setImgs((m) => ({ ...m, [id!]: im }));
      setLayerUploads((n) => n + 1);
      const src = await uploadJpeg("photos", await shrink(im));
      update(id, { src });
      setSessionUploads((u) => [...u, src]);
    } catch {
      if (id) removeLayer(id);
      err(e_.errUpload);
    } finally {
      URL.revokeObjectURL(url);
      if (id) setLayerUploads((n) => n - 1);
    }
  }
  // Re-use an already uploaded image (Uploads gallery): no new upload needed.
  async function addUploaded(src: string) {
    try {
      const im = await loadImage(fileUrl(src));
      const w = Math.min(p.w * 0.5, 300);
      const l = addLayer("image", { src, w, h: (w * im.naturalHeight) / im.naturalWidth });
      setImgs((m) => ({ ...m, [l.id]: im }));
    } catch { err(e_.errSavedPhoto); }
  }
  function applyFrame(id: string) {
    if (cur?.kind === "image") return update(cur.id, { shape: id, h: cur.shape ? cur.h : cur.w });
    pendingFrame.current = id;
    elFile.current?.click();
  }

  // ---- pointer: select, move (with smart guides), resize, rotate, pan the template photo ----
  const pt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), k = p.w / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k };
  };
  const hitAt = (x: number, y: number) => [...mine].reverse().find((l) => inside(l, boxFor(l), x, y));

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (showInside) return;
    const { x, y, k } = pt(e);
    setPop(null);
    setSheet(false);
    if (editing) setEditing(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    const handle = cur && !cur.locked && hitHandle(cur, boxFor(cur), x, y, 14 * k * 1.4);
    if (cur && handle) { act.current = { mode: handle, id: cur.id, start: cur, px: x, py: y }; return; }
    const hit = hitAt(x, y);
    if (hit) {
      setSel(hit.id);
      act.current = { mode: "move", id: hit.id, start: hit, px: x, py: y, wasSelected: hit.id === sel };
      return;
    }
    const slot = slotAt(x, y);
    if (slot) { const l = detach(slot, side); act.current = { mode: "move", id: l.id, start: l, px: x, py: y }; return; }
    setSel(null);
    const r = d.photo;
    if (showBack || !r || x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return;
    if (!img) return fileInput.current?.click();
    act.current = { mode: "pan", x: e.clientX, y: e.clientY };
  };

  // Snap the moving element's edges/centre to the page and to other elements (Canva's pink guides).
  function snapMove(l: Layer, nx: number, ny: number, k: number) {
    const half = (o: Layer) => {
      const b = boxFor(o), a = (o.rot * Math.PI) / 180;
      return { x: (Math.abs(b.w * Math.cos(a)) + Math.abs(b.h * Math.sin(a))) / 2, y: (Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a))) / 2 };
    };
    const me = half(l), xs = [0, p.w / 2, p.w], ys = [0, p.h / 2, p.h];
    for (const o of mine) if (o.id !== l.id) { const h = half(o); xs.push(o.x - h.x, o.x, o.x + h.x); ys.push(o.y - h.y, o.y, o.y + h.y); }
    const fit = (pos: number, h: number, targets: number[]) => {
      let best: { d: number; t: number } | null = null;
      for (const off of [-h, 0, h]) for (const tg of targets) {
        const dd = tg - (pos + off);
        if (Math.abs(dd) < 7 * k && (!best || Math.abs(dd) < Math.abs(best.d))) best = { d: dd, t: tg };
      }
      return best;
    };
    const bx = fit(nx, me.x, xs), by = fit(ny, me.y, ys);
    return { x: nx + (bx?.d ?? 0), y: ny + (by?.d ?? 0), xs: bx ? [bx.t] : [], ys: by ? [by.t] : [] };
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = act.current;
    const { x, y, k } = pt(e);
    if (!a) { // hover feedback (mouse only)
      if (e.pointerType !== "mouse") return;
      const h = cur && !cur.locked && hitHandle(cur, boxFor(cur), x, y, 14 * k * 1.4);
      const hit = h ? cur : hitAt(x, y);
      const slot = !hit && slotAt(x, y);
      const onPhoto = !hit && !slot && d.photo && !showBack && x > d.photo.x && x < d.photo.x + d.photo.w && y > d.photo.y && y < d.photo.y + d.photo.h;
      setHover(hit?.id ?? null);
      setCursor(h === "resize" ? "nwse-resize" : h === "rotate" ? "grab" : hit ? (hit.locked ? "default" : "move") : slot ? "pointer" : onPhoto ? (img ? "grab" : "pointer") : "default");
      return;
    }
    if (a.mode === "pan") {
      if (!img || !d.photo) return;
      const next = { x: pan.x + (e.clientX - a.x) * k, y: pan.y + (e.clientY - a.y) * k };
      act.current = { mode: "pan", x: e.clientX, y: e.clientY };
      return setPan(placeImage(d.photo, img, zoom, next).pan);
    }
    const s = a.start;
    if (s.locked) return;
    if (a.mode === "move") {
      if (!a.moved && Math.hypot(x - a.px, y - a.py) < 3 * k) return; // a click, not a drag
      a.moved = true;
      const r = snapMove(s, s.x + x - a.px, s.y + y - a.py, k);
      setGuides({ xs: r.xs, ys: r.ys });
      update(a.id, { x: Math.round(r.x), y: Math.round(r.y) });
    } else if (a.mode === "resize") { // symmetric about the centre
      const q = toLocal(s, x, y), w = Math.max(20, 2 * (Math.abs(q.x) - PAD));
      update(a.id, s.kind === "text" ? { w, size: Math.max(8, Math.round(((s.size ?? 40) * w) / s.w)) }
        : s.kind === "image" && !s.shape ? { w, h: (w * s.h) / s.w }
        : { w, h: Math.max(4, 2 * (Math.abs(q.y) - PAD)) });
    } else {
      let deg = (Math.atan2(y - s.y, x - s.x) * 180) / Math.PI + 90;
      deg = ((deg % 360) + 360) % 360;
      const near = Math.round(deg / 45) * 45; // snap to 45° steps
      update(a.id, { rot: Math.round(Math.abs(deg - near) < 4 ? near % 360 : deg) });
    }
  };
  const onUp = () => {
    const a = act.current;
    act.current = null;
    // clicking a text that's already selected starts typing (Canva)
    if (a?.mode === "move" && !a.moved && a.wasSelected && a.start.kind === "text" && !a.start.locked) setEditing(a.id);
    setGuides({ xs: [], ys: [] });
    setDragTick((n) => n + 1);
  };

  // ---- keyboard ----
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
      const mod = e.metaKey || e.ctrlKey, key = e.key.toLowerCase();
      if (mod && key === "z") { if (e.shiftKey) redo(); else undo(); }
      else if (mod && key === "y") redo();
      else if (mod && key === "v" && clip.current && !showInside) duplicate(clip.current);
      else if (!cur) return;
      else if (mod && key === "c") clip.current = cur;
      else if (mod && key === "d") duplicate(cur);
      else if (e.key === "Delete" || e.key === "Backspace") removeLayer(cur.id);
      else if (e.key === "Escape") setSel(null);
      else if (e.key === "Enter" && cur.kind === "text" && !cur.locked) setEditing(cur.id);
      else if (e.key.startsWith("Arrow") && !cur.locked) {
        const st = e.shiftKey ? 10 : 1;
        const moves: Record<string, Partial<Layer>> = { ArrowLeft: { x: cur.x - st }, ArrowRight: { x: cur.x + st }, ArrowUp: { y: cur.y - st }, ArrowDown: { y: cur.y + st } };
        if (moves[e.key]) update(cur.id, moves[e.key]);
      } else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  // close popovers on outside click
  useEffect(() => {
    if (!pop) return;
    const h = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest(".pop, [data-pop]")) setPop(null); };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [pop]);

  // ---- save / bag ----
  function render(faceSide: typeof shown, which: "front" | "back", scale: number) {
    const c = document.createElement("canvas");
    c.width = Math.round(p.w * scale); c.height = Math.round(p.h * scale);
    const ctx = c.getContext("2d")!;
    ctx.scale(scale, scale);
    drawDesign(ctx, p, faceSide, { color, texts, img, zoom, pan });
    drawLayers(ctx, layers.filter((l) => l.side === which), imgs, FONTS);
    return c;
  }
  const currentState = (): SavedDesign => ({ design: designIdx, color, texts, photo: d.photo ? photoPath : null, zoom, pan, layers: layers.filter((l) => l.kind !== "image" || l.src), ...(book && { inside: insides[insideIdx].id }) });
  const thumb = () => render(d, "front", 240 / p.w).toDataURL("image/jpeg", 0.8); // always the front

  async function addToBag() {
    if (d.photo && !img) return err(e_.errPhotoFirst);
    if (layerUploads) return err(e_.errElUploading);
    setSaving(true); setNotice(null); setSel(null); setEditing(null);
    try {
      // Print-ready renders at 300 dpi from the same draw function as the preview; one file per face.
      const scale = (p.printInches * 300) / p.w; // e.g. 5" card: 600 → 1500 px
      const [printPath, printBack] = await Promise.all([
        uploadJpeg("designs", await canvasToJpeg(render(d, "front", scale))),
        d.back ? uploadJpeg("designs", await canvasToJpeg(render(d.back, "back", scale))) : undefined,
      ]);
      const old = bag.find((i) => i.id === editingId);
      const item = {
        id: old?.id ?? crypto.randomUUID(), productId: p.id, name: p.name, design: base.designs[designIdx].name, color,
        price, qty: old?.qty ?? 1, thumb: thumb(), print: printPath, printBack, inside: book ? { id: insides[insideIdx].id, name: insides[insideIdx].name, name_mn: insides[insideIdx].name_mn } : undefined, state: currentState(),
      };
      setBag(old ? bag.map((i) => (i.id === old.id ? item : i)) : [...bag, item]);
      router.push(href("/bag"));
    } catch {
      err(e_.errSave);
      setSaving(false);
    }
  }
  async function saveToAccount() {
    if (layerUploads) return err(e_.errElUploading);
    setSaving(true); setNotice(null);
    try {
      const r = await saveDesign({ id: savedId, productId: p.id, state: currentState(), thumb: thumb() });
      if (r.ok) {
        setSavedId(r.data);
        history.replaceState(null, "", `?design=${r.data}`); // further saves update this design
        setNotice({ kind: "ok", text: e_.savedOk });
      } else if (r.error === "signin") setNotice({ kind: "signin", text: e_.signinToSave });
      else err(e_.errSaveDesign);
    } catch {
      err(e_.errSave);
    } finally {
      setSaving(false);
    }
  }
  const busy = uploading || saving || layerUploads > 0;

  // ---- UI pieces ----
  const togglePop = (id: string) => (e: React.MouseEvent<HTMLButtonElement>) =>
    setPop(pop?.id === id ? null : { id, x: e.currentTarget.offsetLeft });

  const field = (tx: TextSlot, which: "front" | "back") => {
    const el = layers.find((l) => l.from === tx.key && l.side === which);
    if (el) return (
      <div key={tx.key} className="styled-field">
        <span>{tx.label}</span>
        <button type="button" className="link" onClick={() => { setFace(which); setSel(el.id); }}>{e_.editElement}</button>
      </div>
    );
    const props = { maxLength: tx.max, value: texts[tx.key] ?? tx.value, onFocus: () => setFace(which),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setTexts({ ...texts, [tx.key]: e.target.value }) };
    return (
      <label key={tx.key}>
        <span className="field-head">{tx.label}
          <button type="button" className="link style-btn" onClick={(e) => { e.preventDefault(); detach(tx, which); }}>✎ {e_.styleText}</button>
        </span>
        {(tx.lines ?? 1) > 1 ? <textarea rows={Math.min(tx.lines!, 6)} {...props} /> : <input type="text" {...props} />}
      </label>
    );
  };

  const shapeThumb = (id: string) => {
    const s = SHAPES[id];
    return (
      <svg viewBox="-8 -8 116 116" aria-hidden="true">
        <path d={s.d} fill={s.stroke ? "none" : "currentColor"} stroke={s.stroke ? "currentColor" : "none"} strokeWidth={s.stroke ? 6 : 0} strokeLinecap="round" />
      </svg>
    );
  };

  const fontSelect = (l: Layer) => (
    <select className="font-pick" value={l.font} onChange={(e) => pickFont(l, e.target.value)} aria-label={e_.font}>
      {FONT_GROUPS.map((g) => (
        <optgroup key={g} label={e_[`fonts_${g}`]}>
          {Object.entries(FONTS).filter(([, f]) => f.group === g).map(([id, f]) => (
            <option key={id} value={id} style={{ fontFamily: f.family ?? `var(${f.cssVar})` }}>{f.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );

  const popover = cur && pop && (
    <div className="pop" style={{ left: Math.max(0, pop.x - 8) }} role="dialog">
      {pop.id === "color" && (
        <>
          <div className="swatches sm">
            {PALETTE.map((hex) => (
              <button key={hex} type="button" aria-label={hex} aria-pressed={cur.color.toLowerCase() === hex} onClick={() => update(cur.id, { color: hex })}>
                <span style={{ background: hex }} />
              </button>
            ))}
          </div>
          <label className="row custom-color">{e_.custom}<input type="color" value={cur.color} onChange={(e) => update(cur.id, { color: e.target.value })} /></label>
        </>
      )}
      {pop.id === "spacing" && (
        <>
          <label>{e_.spacing} · {cur.spacing ?? 0}
            <input type="range" min={-2} max={24} value={cur.spacing ?? 0} onChange={(e) => update(cur.id, { spacing: +e.target.value })} />
          </label>
          <label>{e_.lineHeight} · {(cur.lh ?? 1.25).toFixed(2)}
            <input type="range" min={0.8} max={2.5} step={0.05} value={cur.lh ?? 1.25} onChange={(e) => update(cur.id, { lh: +e.target.value })} />
          </label>
        </>
      )}
      {pop.id === "opacity" && (
        <label>{e_.opacity} · {Math.round(cur.opacity * 100)}%
          <input type="range" min={0.05} max={1} step={0.05} value={cur.opacity} onChange={(e) => update(cur.id, { opacity: +e.target.value })} />
        </label>
      )}
      {pop.id === "stroke" && (
        <label>{e_.thickness} · {cur.stroke ?? 4}
          <input type="range" min={1} max={30} value={cur.stroke ?? 4} onChange={(e) => update(cur.id, { stroke: +e.target.value })} />
        </label>
      )}
      {pop.id === "frame" && (
        <div className="shape-grid sm">
          <button type="button" aria-pressed={!cur.shape} onClick={() => update(cur.id, { shape: undefined, h: (cur.w * (imgs[cur.id]?.naturalHeight ?? cur.h)) / (imgs[cur.id]?.naturalWidth ?? cur.w) })}>
            <Icon name="image" size={22} />
          </button>
          {Object.keys(SHAPES).filter((id) => SHAPES[id].group === "frames").map((id) => (
            <button key={id} type="button" aria-pressed={cur.shape === id} aria-label={id} onClick={() => applyFrame(id)}>{shapeThumb(id)}</button>
          ))}
        </div>
      )}
      {pop.id === "position" && (
        <>
          <p className="pop-title">{e_.layer}</p>
          <div className="pop-grid">
            <button type="button" onClick={() => reorder(cur.id, "up")}>{e_.forward}</button>
            <button type="button" onClick={() => reorder(cur.id, "down")}>{e_.backward}</button>
            <button type="button" onClick={() => reorder(cur.id, "top")}>{e_.toFront}</button>
            <button type="button" onClick={() => reorder(cur.id, "bottom")}>{e_.toBack}</button>
          </div>
          <p className="pop-title">{e_.alignPage}</p>
          <div className="pop-grid three">
            {(["left", "center", "right", "top", "middle", "bottom"] as const).map((how) => (
              <button key={how} type="button" disabled={cur.locked} onClick={() => alignPage(cur, how)}>{e_[`pos_${how}`]}</button>
            ))}
          </div>
          <label>{e_.rotate} · {cur.rot}°
            <input type="range" min={0} max={359} value={cur.rot} disabled={cur.locked} onChange={(e) => update(cur.id, { rot: +e.target.value })} />
          </label>
        </>
      )}
    </div>
  );

  const toolbar = (
    <div className="ctx-bar" role="toolbar" aria-label={e_.toolbar}>
      {!cur && !showInside && <span className="ctx-hint">{mine.length || d.texts.length ? e_.canvasHint : e_.emptyHint}</span>}
      {cur?.kind === "text" && (
        <>
          {fontSelect(cur)}
          <div className="stepper">
            <button type="button" className="tb" aria-label={e_.smaller} onClick={() => update(cur.id, { size: Math.max(8, (cur.size ?? 40) - 2) })}><Icon name="minus" size={16} /></button>
            <input type="number" min={8} max={400} value={cur.size} aria-label={e_.size} onChange={(e) => update(cur.id, { size: Math.min(400, Math.max(8, +e.target.value || 8)) })} />
            <button type="button" className="tb" aria-label={e_.bigger} onClick={() => update(cur.id, { size: Math.min(400, (cur.size ?? 40) + 2) })}><Icon name="plus" size={16} /></button>
          </div>
          <button type="button" className="tb" data-pop title={e_.elColour} aria-label={e_.elColour} onClick={togglePop("color")}>
            <span className="color-a">A<i style={{ background: cur.color }} /></span>
          </button>
          <button type="button" className="tb" title={e_.bold} aria-pressed={!!cur.bold} onClick={() => update(cur.id, { bold: !cur.bold })}><b>B</b></button>
          <button type="button" className="tb" title={e_.italic} aria-pressed={!!cur.italic} onClick={() => update(cur.id, { italic: !cur.italic })}><i className="serif">I</i></button>
          <button type="button" className="tb" title={e_[`align_${cur.align ?? "center"}`]}
            onClick={() => update(cur.id, { align: ({ left: "center", center: "right", right: "left" } as const)[cur.align ?? "center"] })}>
            <span aria-hidden="true" className={`al al-${cur.align ?? "center"}`}><i /><i /><i /></span><span className="sr-only">{e_[`align_${cur.align ?? "center"}`]}</span>
          </button>
          <button type="button" className="tb" data-pop title={e_.spacing} aria-label={e_.spacing} onClick={togglePop("spacing")}><Icon name="spacing" size={18} /></button>
        </>
      )}
      {cur && isShape(cur) && (
        <>
          <button type="button" className="tb" data-pop title={e_.elColour} aria-label={e_.elColour} onClick={togglePop("color")}><span className="chip" style={{ background: cur.color }} /></button>
          {SHAPES[cur.shape ?? ""]?.stroke && <button type="button" className="tb wide" data-pop onClick={togglePop("stroke")}>{e_.thickness}</button>}
        </>
      )}
      {cur?.kind === "image" && <button type="button" className="tb wide" data-pop onClick={togglePop("frame")}><Icon name="frame" size={16} /> {e_.frame}</button>}
      {cur && (
        <>
          <span className="sep" aria-hidden="true" />
          <button type="button" className="tb" data-pop title={e_.opacity} aria-label={e_.opacity} onClick={togglePop("opacity")}><Icon name="droplet" size={18} /></button>
          <button type="button" className="tb wide" data-pop onClick={togglePop("position")}><Icon name="layers" size={16} /> {e_.position}</button>
          <button type="button" className="tb" title={cur.locked ? e_.unlock : e_.lock} aria-label={cur.locked ? e_.unlock : e_.lock} aria-pressed={!!cur.locked}
            onClick={() => update(cur.id, { locked: !cur.locked })}><Icon name={cur.locked ? "lock" : "unlock"} size={18} /></button>
          <button type="button" className="tb" title={`${e_.duplicate} (Ctrl+D)`} aria-label={e_.duplicate} onClick={() => duplicate(cur)}><Icon name="copy" size={18} /></button>
          <button type="button" className="tb danger" title={`${e_.del} (Delete)`} aria-label={e_.del} onClick={() => removeLayer(cur.id)}><Icon name="trash" size={18} /></button>
        </>
      )}
      {popover}
    </div>
  );

  // Text typed straight onto the canvas: a transparent textarea laid exactly over the element.
  const ed = layers.find((l) => l.id === editing && l.side === side);
  const inlineEditor = ed && (() => {
    const b = boxFor(ed), v = FONTS[ed.font ?? ""]?.vertical, s = disp;
    const w = (v ? b.h : ed.w) * s + 4, h = (v ? ed.w : b.h) * s + 4;
    return (
      <textarea
        className="inline-text" autoFocus value={ed.text} aria-label={e_.elText} spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => update(ed.id, { text: e.target.value })}
        onBlur={() => setEditing(null)}
        onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}
        style={{
          left: ed.x * s - w / 2, top: ed.y * s - h / 2, width: w, height: h,
          transform: v ? undefined : `rotate(${ed.rot}deg)`, writingMode: v ? "vertical-lr" : undefined,
          font: fontOf({ ...ed, size: (ed.size ?? 40) * s }, FONTS), color: ed.color, opacity: ed.opacity,
          textAlign: ed.align ?? "center", lineHeight: ed.lh ?? 1.25, letterSpacing: `${(ed.spacing ?? 0) * s}px`,
        }}
      />
    );
  })();

  const uploads = [...new Set([photoPath, ...layers.map((l) => l.src), ...sessionUploads].filter((x): x is string => !!x))];

  return (
    <div className="studio">
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={elFile} type="file" accept="image/*" hidden onChange={(e) => { addImageLayer(e.target.files?.[0]); e.target.value = ""; }} />

      <header className="studio-top">
        <Link href={href("/")} className="logo st-logo" aria-label={t.nav.home}>Mémoire</Link>
        <div className="st-title">
          <Link href={href(`/shop/${p.cat}`)} className="st-back">{t.cats[p.cat]}</Link><span aria-hidden="true" className="muted">/</span>
          <h1>{p.name}</h1>
          <span className="muted">${price} {e_.each}</span>
        </div>
        <div className="st-tools">
          <button type="button" className="tb" onClick={undo} disabled={!canUndo} title={`${e_.undo} (Ctrl+Z)`} aria-label={e_.undo}><Icon name="undo" size={18} /></button>
          <button type="button" className="tb" onClick={redo} disabled={!canRedo} title={`${e_.redo} (Ctrl+Shift+Z)`} aria-label={e_.redo}><Icon name="redo" size={18} /></button>
          {d.back && (
            <div className="faces" role="group" aria-label={e_.sideShown}>
              <button type="button" aria-pressed={face === "front"} onClick={() => { setFace("front"); setSel(null); }}>{book ? e_.cover : e_.front}</button>
              <button type="button" aria-pressed={showBack} onClick={() => { setFace("back"); setSel(null); }}>{book ? e_.firstPage : e_.back}</button>
              {book && <button type="button" aria-pressed={showInside} onClick={() => { setFace("inside"); setSel(null); setTab("pages"); }}>{e_.insidePages}</button>}
            </div>
          )}
        </div>
        <div className="st-actions">
          <span className="hide-sm st-nav"><LanguageSwitch /><Link href={href("/bag")} className="icon-link" aria-label={t.nav.bag}><Icon name="bag" /> <BagCount /></Link></span>
          <button type="button" className="ghost" onClick={saveToAccount} disabled={busy}>
            <Icon name="heart" size={18} /> <span className="hide-sm">{savedId ? e_.saveChanges : e_.saveDesign}</span>
          </button>
          <button type="button" className="cta" onClick={addToBag} disabled={busy}>
            {uploading || layerUploads ? e_.uploadingPhoto : saving ? e_.savingDesign : <><Icon name="bag" size={18} /> {editingId ? e_.updateBag : e_.addToBag} · ${price}</>}
          </button>
        </div>
      </header>

      <div className={`studio-body${tab ? "" : " no-panel"}`}>
        <nav className="rail" role="tablist" aria-label={e_.tools}>
          {tabs.map(([id, icon]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} disabled={showInside && id !== "pages"} onClick={() => {
              if (!matchMedia("(max-width: 900px)").matches) return setTab(tab === id ? null : id);
              if (sheet && tab === id) setSheet(false); else { setTab(id); setSheet(true); }
            }}>
              <Icon name={icon} size={22} /><span>{e_[`tab_${id}`]}</span>
            </button>
          ))}
        </nav>

        {tab && (
          <aside className={`panel${sheet ? " open" : ""}`} role="tabpanel" aria-label={e_[`tab_${tab}`]}>
            <div className="panel-head">
              <h2>{e_[`tab_${tab}`]}</h2>
              <button type="button" className="tb" onClick={() => { setTab(null); setSheet(false); }} aria-label={e_.close}><Icon name="x" size={18} /></button>
            </div>

            {tab === "design" && (
              <>
                <p className="muted small">{p.blurb}</p>
                <div className="design-grid">
                  {p.designs.map((x, i) => (
                    <button key={x.name} type="button" aria-pressed={i === designIdx} onClick={() => setDesignIdx(i)}>
                      <DesignCanvas productId={p.id} design={i} color={color} />
                      <span>{x.name}</span>
                      <small>{x.photo ? e_.withPhoto : e_.textOnly}{x.back ? ` · ${e_.twoSides}` : ""}</small>
                    </button>
                  ))}
                </div>
                {p.pair && (
                  <Link className="pair-link" href={href(`/product/${p.pair.id}`)}>
                    {p.pair.kind === "inside" ? e_.pairInside : e_.pairOutside} <Icon name="arrow" size={16} />
                  </Link>
                )}
              </>
            )}

            {tab === "pages" && book && (
              <>
                <p className="muted small">{e_.pagesHint}</p>
                <div className="design-grid">
                  {insides.map((x, i) => (
                    <button key={x.id} type="button" aria-pressed={i === insideIdx} onClick={() => { setInsideIdx(i); setFace("inside"); setSel(null); }}>
                      <InsideThumb p={p} spec={x.spec} /><span>{lang === "mn" ? x.name_mn : x.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {tab === "text" && (
              <>
                <button type="button" className="preset h" onClick={() => addText({ text: e_.heading, font: "serif", size: 64, bold: true })}>{e_.addHeading}</button>
                <button type="button" className="preset s" onClick={() => addText({ text: e_.subheading.toUpperCase(), font: "sans", size: 24, spacing: 4 })}>{e_.addSubheading}</button>
                <button type="button" className="preset b" onClick={() => addText({ text: e_.body, font: "serif", size: 26 })}>{e_.addBody}</button>
                <p className="panel-sub">{e_.fontCombos}</p>
                <div className="combo-grid">
                  {COMBOS.map((c) => (
                    <button key={c.font} type="button" onClick={() => addText({ text: c[lang], font: c.font, size: c.size, spacing: c.spacing })}
                      style={{ fontFamily: FONTS[c.font].family ?? undefined, fontSize: c[lang].length > 13 ? 16 : undefined }} className={FONTS[c.font].vertical ? "vertical" : undefined}>
                      {c[lang]}
                    </button>
                  ))}
                </div>
                <p className="panel-sub">{e_.templateText}</p>
                {d.back && <p className="face-label">{e_.front}</p>}
                {d.texts.map((tx) => field(tx, "front"))}
                {d.back && <p className="face-label">{e_.back}</p>}
                {d.back?.texts.map((tx) => field(tx, "back"))}
              </>
            )}

            {tab === "elements" && (
              <>
                <p className="panel-sub">{e_.shapes}</p>
                <div className="shape-grid">
                  {Object.keys(SHAPES).filter((id) => SHAPES[id].group === "shapes").map((id) => (
                    <button key={id} type="button" aria-label={id} onClick={() => addShape(id)}>{shapeThumb(id)}</button>
                  ))}
                </div>
                <p className="panel-sub">{e_.lines}</p>
                <div className="shape-grid">
                  {Object.keys(SHAPES).filter((id) => SHAPES[id].group === "lines").map((id) => (
                    <button key={id} type="button" aria-label={id} onClick={() => addShape(id)}>{shapeThumb(id)}</button>
                  ))}
                </div>
                <p className="panel-sub">{e_.frames}</p>
                <small className="hint">{e_.framesHint}</small>
                <div className="shape-grid frames">
                  {Object.keys(SHAPES).filter((id) => SHAPES[id].group === "frames").map((id) => (
                    <button key={id} type="button" aria-label={id} onClick={() => applyFrame(id)}>{shapeThumb(id)}</button>
                  ))}
                </div>
              </>
            )}

            {tab === "uploads" && (
              <>
                <button type="button" className="dropzone" onClick={() => elFile.current?.click()}>
                  <Icon name="upload" size={22} /> <strong>{e_.uploadImage}</strong><small>{e_.dropAnywhere}</small>
                </button>
                {d.photo && !showBack && (
                  <>
                    <p className="panel-sub">{e_.templatePhoto}</p>
                    <div className="row">
                      <button type="button" className="ghost" onClick={() => fileInput.current?.click()} disabled={uploading}>
                        <Icon name="upload" size={18} /> {img ? e_.replace : e_.upload}
                      </button>
                      {img && <button type="button" className="link" onClick={removePhoto}>{e_.remove}</button>}
                    </div>
                    <span className="hint" role="status">{uploading ? e_.uploading : photoPath ? e_.photoSaved : img ? "" : e_.dropHint}</span>
                    {img && (
                      <label>{e_.zoom}
                        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} />
                      </label>
                    )}
                  </>
                )}
                {uploads.length > 0 && (
                  <>
                    <p className="panel-sub">{e_.yourUploads}</p>
                    <div className="upload-grid">
                      {uploads.map((src) => (
                        <button key={src} type="button" onClick={() => addUploaded(src)} aria-label={e_.addImage}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- private blob via our file route */}
                          <img src={fileUrl(src)} alt="" loading="lazy" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {tab === "colour" && (
              <>
                <p className="panel-sub">{e_.paper}</p>
                <div className="paper-grid">
                  {Object.entries(COLORS).map(([name, hex]) => (
                    <button key={name} type="button" aria-pressed={name === color} onClick={() => setColor(name)}>
                      <span style={{ background: hex }} />{t.colors[name]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}

        <section className="workspace">
          {toolbar}
          <div
            className="canvas-area"
            onPointerDown={(e) => { if (e.target === e.currentTarget) { setSel(null); setPop(null); } }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (showInside) return;
              const f = e.dataTransfer.files[0];
              if (d.photo && !img && !showBack) loadFile(f); else addImageLayer(f);
            }}
          >
            <div className="canvas-wrap">
              <canvas
                ref={canvas} width={p.w} height={p.h} className="paper" role="img" aria-label={fmt(e_.preview, { name: p.name })}
                style={{ cursor }}
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                onPointerLeave={() => setHover(null)}
                onDoubleClick={() => cur?.kind === "text" && !cur.locked && setEditing(cur.id)}
              />
              {inlineEditor}
            </div>
          </div>
          <p className="ws-foot hint">
            {showInside ? e_.insideHint : showBack && !shown.paper ? e_.guidesHint : d.stamp ? e_.stampHint : e_.shortcuts}
          </p>
          {notice && (
            <p className={`toast ${notice.kind === "ok" ? "ok" : "error"}`} role={notice.kind === "ok" ? "status" : "alert"}>
              {notice.text}{" "}
              {notice.kind === "signin" && <Link href={href(`/sign-in?next=${encodeURIComponent(href(`/product/${p.id}`))}`)}>{e_.signIn}</Link>}
              <button type="button" className="tb" onClick={() => setNotice(null)} aria-label={e_.close}><Icon name="x" size={16} /></button>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function InsideThumb({ p, spec }: { p: Product; spec: InsideDesign["spec"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { t, lang } = useI18n();
  useEffect(() => { drawInside(ref.current!.getContext("2d")!, p, spec, lang, t.editor.photoSlot); }, [p, spec, lang, t.editor]);
  return <canvas ref={ref} width={p.w} height={p.h} aria-hidden="true" />;
}
