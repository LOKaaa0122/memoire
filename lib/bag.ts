import { useSyncExternalStore } from "react";
import { getDict, hasLocale } from "./i18n";
import type { Layer } from "./layers";
import type { InsideRef } from "./products";

// Everything needed to reopen a design in the editor.
export type SavedDesign = {
  design: number; color: string; texts: Record<string, string>;
  photo: string | null; zoom: number; pan: { x: number; y: number };
  layers?: Layer[]; // customer's own elements
  inside?: string; // books: inside_design id
};

export type BagItem = {
  id: string; productId: string; name: string; design: string; color: string;
  price: number; qty: number; thumb: string;
  state?: SavedDesign; // missing on items added before step 2
  print?: string; // Blob pathname of the print-ready JPEG (front)
  printBack?: string; // back face, for two-sided products
  inside?: InsideRef; // books: the premade inside design
};

// ponytail: bag lives in localStorage (≈5 MB, thumbs ~20 KB each); move to a DB with accounts in step 3.
const KEY = "bag";
const EMPTY: BagItem[] = [];
const listeners = new Set<() => void>();
let cache: BagItem[] | null = null;

const read = () => (cache ??= JSON.parse(localStorage.getItem(KEY) || "[]") as BagItem[]);

function subscribe(fn: () => void) {
  const onStorage = () => { cache = null; fn(); }; // other tabs
  listeners.add(fn);
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

export const useBag = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function setBag(items: BagItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    const l = document.documentElement.lang;
    alert(getDict(hasLocale(l) ? l : "mn").bag.full); // rare: localStorage quota exceeded
    return;
  }
  cache = items;
  listeners.forEach((l) => l());
}
