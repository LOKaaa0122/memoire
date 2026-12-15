"use client";
import { useBag } from "@/lib/bag";
import { fmt } from "@/lib/i18n";
import { useI18n } from "./I18n";

// Visible badge + one atomic status message for screen readers ("3 items in bag").
export default function BagCount() {
  const { t } = useI18n();
  const n = useBag().reduce((s, i) => s + i.qty, 0);
  return (
    <>
      {n > 0 && <span className="bag-count" aria-hidden="true">{n}</span>}
      <span className="sr-only" role="status" aria-atomic="true">{n === 1 ? t.bagCount.one : fmt(t.bagCount.other, { n })}</span>
    </>
  );
}
