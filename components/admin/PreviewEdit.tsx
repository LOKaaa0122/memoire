"use client";
import { useRef, useState, useTransition } from "react";
import { setPreview } from "@/lib/admin-actions";
import { loadImage, shrink, uploadJpeg } from "@/lib/upload";
import { useI18n } from "@/components/I18n";

// Change / reset a product's preview photo from the admin products table.
export default function PreviewEdit({ id, hasImage }: { id: string; hasImage: boolean }) {
  const { t } = useI18n();
  const a = t.admin;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [, start] = useTransition();

  async function pick(file?: File) {
    if (!file?.type.startsWith("image/")) return;
    setBusy(true); setError(false);
    const url = URL.createObjectURL(file);
    try {
      const path = await uploadJpeg("previews", await shrink(await loadImage(url), 1600));
      start(() => setPreview(id, path));
    } catch {
      setError(true);
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }

  return (
    <span className="preview-edit">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" className="link" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? a.uploading : hasImage ? a.changePhoto : a.addPhoto}
      </button>
      {hasImage && !busy && <button type="button" className="link muted" onClick={() => start(() => setPreview(id, null))}>{a.removePhoto}</button>}
      {error && <small className="error" role="alert">{a.photoError}</small>}
    </span>
  );
}
