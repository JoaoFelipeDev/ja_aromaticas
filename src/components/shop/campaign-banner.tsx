import { useEffect, useState } from "react";
import { productImageUrl } from "@/lib/catalog";
import type { CampaignSlide } from "@/lib/campaigns";

function slideSrc(path: string) {
  if (path.startsWith("/") || path.startsWith("http") || path.startsWith("data:")) return path;
  return productImageUrl(path);
}

export function CampaignBanner({ slides }: { slides: CampaignSlide[] }) {
  const [index, setIndex] = useState(0);
  const current = slides[index] ?? slides[0];
  const ids = slides.map((slide) => slide.id).join();

  useEffect(() => {
    setIndex(0);
  }, [ids]);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((value) => (value + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [slides.length, index]);

  if (!current) return null;

  return (
    <section className="relative overflow-hidden bg-cafe" aria-label="Campanhas">
      <a href={current.href} className="block">
        <div className="relative h-[22rem] md:h-[32rem] lg:h-[38rem]">
          <img
            src={slideSrc(current.image_path)}
            alt={current.title}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-cafe/70 via-cafe/10 to-cafe/20" />
          <div className="absolute inset-x-6 bottom-12 text-right md:inset-x-14 md:bottom-16">
            <p className="font-serif text-4xl leading-tight text-gold md:text-6xl lg:text-7xl">
              {current.title}
            </p>
            {current.subtitle ? (
              <p className="mt-3 text-sm tracking-[0.12em] text-ivory/90 md:text-base">
                {current.subtitle}
              </p>
            ) : null}
          </div>
        </div>
      </a>
      {slides.length > 1 ? (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Campanha ${i + 1}`}
              className={`h-2.5 w-2.5 rounded-full border border-ivory/80 ${
                i === index ? "bg-gold" : "bg-ivory/30"
              }`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
