// Generates the premade inside-page designs and upserts them into inside_design. Usage: npm run db:seed
// Coordinates are design px: notebooks 600×840, albums 600×600. Item types: see InsideItem in lib/products.ts.
import pg from "pg";

const RULE = "#d9d1c4", INK = "#57534e", GOLD = "#a16207", ROSE = "#e7a3a3", SOFT = "#f1ebe1";
const T = (en, mn) => ({ en, mn });
const label = (x, y, text, o = {}) => ({ t: "text", x, y, text, size: 13, font: "sans", spacing: 3, color: INK, ...o });
const lines = (y0, y1, gap = 32, x0 = 54, x1 = 546, o = {}) => ({ t: "lines", x0, x1, y0, y1, gap, color: RULE, ...o });
const photo = (x, y, w, h) => ({ t: "photo", x, y, w, h });
const box = (x, y, w, h, o = {}) => ({ t: "rect", x, y, w, h, stroke: RULE, ...o });
const range = (n) => [...Array(n).keys()];

const NB_DAYS = [T("MON", "ДАВАА"), T("TUE", "МЯГМАР"), T("WED", "ЛХАГВА"), T("THU", "ПҮРЭВ"), T("FRI", "БААСАН"), T("SAT", "БЯМБА"), T("SUN", "НЯМ")];

const notebook = [
  ["lined", "Lined", "Шугамтай", [label(390, 70, T("DATE", "ОГНОО")), { t: "line", x0: 450, y0: 74, x1: 546, y1: 74, color: RULE }, lines(120, 800)]],
  ["college", "College ruled", "Захтай шугам", [lines(110, 800, 28, 30, 570), { t: "line", x0: 96, y0: 40, x1: 96, y1: 820, color: ROSE, w: 1.5 }, { t: "line", x0: 30, y0: 82, x1: 570, y1: 82, color: "#9fb4cc", w: 1.5 }]],
  ["dotted", "Dotted", "Цэгтэй", [{ t: "dots", x0: 48, x1: 552, y0: 48, y1: 792, gap: 24, color: "#c9c0b2" }]],
  ["grid", "Grid", "Тортой", [{ t: "grid", x0: 48, x1: 552, y0: 48, y1: 792, gap: 24, color: "#e0d8cb" }, box(48, 48, 504, 744, { stroke: "#cfc6b7" })]],
  ["plain", "Plain", "Хоосон", [{ t: "circle", x: 300, y: 800, r: 3, fill: RULE }]],
  ["daily", "Daily planner", "Өдрийн төлөвлөгөө", [
    label(54, 70, T("DATE", "ОГНОО")), { t: "line", x0: 120, y0: 74, x1: 300, y1: 74, color: RULE },
    label(54, 130, T("TOP 3", "ГОЛ 3"), { color: GOLD }),
    ...range(3).flatMap((i) => [box(54, 150 + i * 36, 16, 16), { t: "line", x0: 84, y0: 166 + i * 36, x1: 300, y1: 166 + i * 36, color: RULE }]),
    label(330, 130, T("SCHEDULE", "ХУВААРЬ"), { color: GOLD }),
    ...range(11).flatMap((i) => [label(330, 172 + i * 34, String(8 + i).padStart(2, "0"), { size: 12, spacing: 1 }), { t: "line", x0: 362, y0: 176 + i * 34, x1: 546, y1: 176 + i * 34, color: RULE }]),
    label(54, 300, T("NOTES", "ТЭМДЭГЛЭЛ"), { color: GOLD }), lines(340, 560, 32, 54, 300),
    box(54, 600, 492, 190, { fill: SOFT, stroke: null, r: 10 }), label(74, 632, T("DON'T FORGET", "БҮҮ МАРТ"), { color: GOLD }),
  ]],
  ["weekly", "Weekly", "Долоо хоног", [
    label(54, 70, T("WEEK OF", "ДОЛОО ХОНОГ")), { t: "line", x0: 170, y0: 74, x1: 330, y1: 74, color: RULE },
    ...NB_DAYS.flatMap((d, i) => [box(54, 100 + i * 100, 492, 90, { r: 8 }), label(70, 126 + i * 100, d, { color: GOLD, size: 12 }), lines(150 + i * 100, 185 + i * 100, 28, 70, 530)]),
  ]],
  ["cornell", "Cornell notes", "Корнелл тэмдэглэл", [
    label(54, 70, T("TOPIC", "СЭДЭВ")), { t: "line", x0: 120, y0: 74, x1: 546, y1: 74, color: RULE },
    { t: "line", x0: 190, y0: 100, x1: 190, y1: 640, color: GOLD, w: 1.2 }, label(54, 124, T("CUES", "ТҮЛХҮҮР"), { color: GOLD, size: 12 }),
    lines(130, 640, 30, 200, 546), { t: "line", x0: 54, y0: 656, x1: 546, y1: 656, color: GOLD, w: 1.2 },
    label(54, 690, T("SUMMARY", "ДҮГНЭЛТ"), { color: GOLD, size: 12 }), lines(720, 800, 30),
  ]],
  ["journal", "Gratitude journal", "Талархлын тэмдэглэл", [
    { t: "text", x: 300, y: 96, text: T("Today I am grateful for", "Өнөөдөр би талархаж байна"), size: 30, font: "serif", italic: true, color: INK, align: "center" },
    ...range(3).flatMap((i) => [{ t: "text", x: 54, y: 160 + i * 44, text: `${i + 1}.`, size: 18, font: "serif", color: GOLD }, { t: "line", x0: 80, y0: 164 + i * 44, x1: 546, y1: 164 + i * 44, color: RULE }]),
    label(54, 330, T("MOOD", "СЭТГЭЛ ХӨДЛӨЛ"), { color: GOLD }), ...range(5).map((i) => ({ t: "circle", x: 200 + i * 52, y: 325, r: 15, stroke: RULE })),
    label(54, 400, T("TODAY'S STORY", "ӨНӨӨДРИЙН ТҮҮХ"), { color: GOLD }), lines(440, 800),
  ]],
  ["habits", "Habit tracker", "Зуршлын хяналт", [
    { t: "text", x: 300, y: 90, text: T("Habit tracker", "Зуршлын хяналт"), size: 34, font: "serif", color: INK, align: "center" },
    label(300, 124, T("MONTH ________", "САР ________"), { align: "center", size: 12 }),
    ...range(31).map((d) => label(184 + d * 12 + 5, 176, String(d + 1), { size: 7, spacing: 0, align: "center" })),
    ...range(10).flatMap((r) => [{ t: "line", x0: 54, y0: 214 + r * 56, x1: 170, y1: 214 + r * 56, color: RULE }, { t: "grid", x0: 184, x1: 556, y0: 190 + r * 56, y1: 214 + r * 56, gap: 12, color: "#e0d8cb" }]),
  ]],
  ["recipe", "Recipe", "Жор", [
    label(54, 70, T("RECIPE", "ЖОР"), { color: GOLD }), { t: "line", x0: 54, y0: 112, x1: 546, y1: 112, color: INK },
    label(54, 146, T("SERVES", "ХҮН")), label(220, 146, T("TIME", "ХУГАЦАА")), label(400, 146, T("LEVEL", "ТҮВШИН")),
    box(54, 180, 180, 610, { fill: SOFT, stroke: null, r: 10 }), label(74, 214, T("INGREDIENTS", "ОРЦ"), { color: GOLD, size: 12 }), lines(250, 780, 30, 74, 214),
    label(260, 214, T("METHOD", "ХИЙХ АРГА"), { color: GOLD, size: 12 }), lines(250, 790, 30, 260, 546),
  ]],
  ["sketch", "Sketch & notes", "Зураг & тэмдэглэл", [box(54, 54, 492, 420, { r: 8 }), lines(520, 800)]],
];

const album = [
  ["one", "One photo", "Нэг зураг", [photo(60, 60, 480, 480)]],
  ["two", "Two photos", "Хоёр зураг", [photo(50, 60, 240, 480), photo(310, 60, 240, 480)]],
  ["three", "Feature & two", "Гол ба хоёр зураг", [photo(40, 40, 330, 520), photo(390, 40, 170, 250), photo(390, 310, 170, 250)]],
  ["four", "Four photos", "Дөрвөн зураг", [photo(50, 50, 240, 240), photo(310, 50, 240, 240), photo(50, 310, 240, 240), photo(310, 310, 240, 240)]],
  ["six", "Six minis", "Зургаан жижиг", range(6).map((i) => photo(40 + (i % 3) * 180, 110 + Math.floor(i / 3) * 200, 160, 180))],
  ["caption", "Photo & caption", "Зураг ба тайлбар", [photo(60, 50, 480, 380), lines(480, 570, 32, 80, 520)]],
  ["polaroid", "Polaroid", "Полароид", [
    box(110, 50, 380, 470, { fill: "#ffffff", stroke: "#e7e0d4", r: 4 }), photo(130, 70, 340, 340),
    { t: "line", x0: 150, y0: 470, x1: 450, y1: 470, color: RULE }]],
  ["story", "Photo story", "Зурган түүх", [
    photo(40, 40, 520, 300),
    label(40, 386, T("DATE", "ОГНОО"), { color: GOLD }), { t: "line", x0: 100, y0: 390, x1: 280, y1: 390, color: RULE },
    label(310, 386, T("PLACE", "ГАЗАР"), { color: GOLD }), { t: "line", x0: 380, y0: 390, x1: 560, y1: 390, color: RULE },
    lines(440, 570, 32, 40, 560)]],
  ["plain", "Plain", "Хоосон", []],
];

const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
await client.connect();
const all = [...notebook.map((x) => ["notebook", ...x]), ...album.map((x) => ["album", ...x])];
for (const [i, [book, key, name, nameMn, items]] of all.entries())
  await client.query(
    `insert into inside_design (id, book, name, name_mn, spec, sort) values ($1, $2, $3, $4, $5, $6)
     on conflict (id) do update set name = $3, name_mn = $4, spec = $5, sort = $6`, // keeps admin's hidden flag
    [`${book}-${key}`, book, name, nameMn, JSON.stringify({ items }), i]);
console.log(`seeded ${all.length} inside designs`);
await client.end();
