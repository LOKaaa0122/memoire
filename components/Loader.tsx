"use client";
import { useEffect, useRef } from "react";
import { useI18n } from "./I18n";
import animationData from "./loader.json"; // Lottie: a pen writes a letter on a card (components/loader.json)

export default function Loader() {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let anim: { destroy(): void } | undefined, gone = false;
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (gone || !box.current) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const a = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: !still, autoplay: !still, animationData });
      if (still) a.goToAndStop(54, true); // finished letter, no motion
      anim = a;
    });
    return () => { gone = true; anim?.destroy(); };
  }, []);

  return (
    <div className="loader" role="status">
      <div ref={box} className="loader-anim" aria-hidden="true" />
      <span>{t.loading}</span>
    </div>
  );
}
