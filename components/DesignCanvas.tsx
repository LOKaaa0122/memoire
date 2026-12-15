"use client";
import { useEffect, useRef } from "react";
import { getProduct } from "@/lib/products";
import { drawDesign, fontsReady } from "@/lib/render";
import { useI18n } from "./I18n";

// Static preview of a product's default design (grid thumbnails, hero), in the page's language.
export default function DesignCanvas({ productId, design = 0, color }: { productId: string; design?: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { lang, t } = useI18n();
  const p = getProduct(productId, lang)!;
  useEffect(() => {
    const d = p.designs[design];
    const draw = () => drawDesign(ref.current!.getContext("2d")!, p, d, { color: color ?? p.color, texts: {}, labels: t.editor });
    draw();
    fontsReady().then(draw);
  }, [p, design, color, t]);
  return <canvas ref={ref} width={p.w} height={p.h} className="paper" role="img" aria-label={`${p.name}, ${p.designs[design].name}`} />;
}
