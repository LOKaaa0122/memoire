// Vector shapes for the elements library, in a 100×100 box. Drawn as paths, so they stay sharp in 300 dpi prints.
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
function star(points: number, outer: number, inner: number) {
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i ? "L" : "M"}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }
  return d + "Z";
}
const petals = (n: number) =>
  Array.from({ length: n }, (_, i) => circle(50 + 27 * Math.cos((2 * Math.PI * i) / n), 50 + 27 * Math.sin((2 * Math.PI * i) / n), 22)).join("") + circle(50, 50, 22);

export type Shape = { d: string; stroke?: boolean; group: "shapes" | "lines" | "frames" };

export const SHAPES: Record<string, Shape> = {
  square: { d: "M0 0H100V100H0Z", group: "shapes" },
  rounded: { d: "M18 0H82A18 18 0 0 1 100 18V82A18 18 0 0 1 82 100H18A18 18 0 0 1 0 82V18A18 18 0 0 1 18 0Z", group: "shapes" },
  circle: { d: circle(50, 50, 50), group: "shapes" },
  triangle: { d: "M50 4L97 94H3Z", group: "shapes" },
  star: { d: star(5, 50, 21), group: "shapes" },
  heart: { d: "M50 92C22 70 2 52 2 30 2 14 14 3 28 3c9 0 17 5 22 13 5-8 13-13 22-13 14 0 26 11 26 27 0 22-20 40-48 62Z", group: "shapes" },
  sparkle: { d: "M50 0C54 34 66 46 100 50 66 54 54 66 50 100 46 66 34 54 0 50 34 46 46 34 50 0Z", group: "shapes" },
  flower: { d: petals(6), group: "shapes" },
  burst: { d: star(12, 50, 38), group: "shapes" },
  arch: { d: "M6 100V46a44 44 0 0 1 88 0v54Z", group: "shapes" },
  blob: { d: "M73 12c15 10 25 30 19 49-6 19-26 34-47 32C24 91 5 76 4 55 3 34 18 14 38 7c12-4 24-2 35 5Z", group: "shapes" },
  bubble: { d: "M12 8h76a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H42L22 92l4-20H12A10 10 0 0 1 2 62V18A10 10 0 0 1 12 8Z", group: "shapes" },
  arrow: { d: "M2 40h60V18l36 32-36 32V60H2Z", group: "shapes" },
  leaf: { d: "M6 94C6 40 40 6 94 6c0 54-34 88-88 88Z", group: "shapes" },
  moon: { d: "M62 4a46 46 0 1 0 34 66A38 38 0 1 1 62 4Z", group: "shapes" },
  line: { d: "M0 50H100", stroke: true, group: "lines" },
  wave: { d: "M0 50C12.5 15 25 15 37.5 50S62.5 85 75 50 87.5 15 100 50", stroke: true, group: "lines" },
  ring: { d: circle(50, 50, 48), stroke: true, group: "lines" },
  box: { d: "M2 2H98V98H2Z", stroke: true, group: "lines" },
  // photo frames (crop an image to the shape)
  "frame-circle": { d: circle(50, 50, 50), group: "frames" },
  "frame-rounded": { d: "M18 0H82A18 18 0 0 1 100 18V82A18 18 0 0 1 82 100H18A18 18 0 0 1 0 82V18A18 18 0 0 1 18 0Z", group: "frames" },
  "frame-arch": { d: "M0 100V50a50 50 0 0 1 100 0v50Z", group: "frames" },
  "frame-heart": { d: "M50 92C22 70 2 52 2 30 2 14 14 3 28 3c9 0 17 5 22 13 5-8 13-13 22-13 14 0 26 11 26 27 0 22-20 40-48 62Z", group: "frames" },
  "frame-star": { d: star(5, 50, 24), group: "frames" },
  "frame-blob": { d: "M73 12c15 10 25 30 19 49-6 19-26 34-47 32C24 91 5 76 4 55 3 34 18 14 38 7c12-4 24-2 35 5Z", group: "frames" },
};

/** The shape as a path filling a w×h box centred on the origin. */
export function shapePath(id: string, w: number, h: number) {
  const path = new Path2D();
  path.addPath(new Path2D((SHAPES[id] ?? SHAPES.square).d), new DOMMatrix().translate(-w / 2, -h / 2).scale(w / 100, h / 100));
  return path;
}
