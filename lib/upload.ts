import { upload } from "@vercel/blob/client";

// photos/ = customer uploads, designs/ = print-ready renders, previews/ = admin product photos. Always <uuid>.jpg.
export const PATH_RE = /^(photos|designs|previews)\/[0-9a-f-]{36}\.jpg$/;

export const fileUrl = (pathname: string) => `/api/file/${pathname}`;

export async function uploadJpeg(folder: "photos" | "designs" | "previews", data: Blob) {
  const res = await upload(`${folder}/${crypto.randomUUID()}.jpg`, data, {
    access: "private",
    handleUploadUrl: "/api/upload",
    contentType: "image/jpeg",
  });
  return res.pathname;
}

export const canvasToJpeg = (c: HTMLCanvasElement, quality = 0.92) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("Could not encode image"))), "image/jpeg", quality));

// Phone photos are 3–5 MB; 2400px on the long side still prints sharp on a 5×7" card.
export function shrink(img: HTMLImageElement, max = 2400) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return canvasToJpeg(c, 0.9);
}

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error("That image could not be opened."));
    img.src = src;
  });
