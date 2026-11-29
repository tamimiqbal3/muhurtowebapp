"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SafeImage } from "../ui/SafeImage";
import { FadeUp, Stagger, StaggerItem } from "../motion/InView";
import { formatBDT } from "@/lib/format";
import { priceSuffix } from "@/lib/pricing";
import { localizeCategory } from "@/data/i18n-data";
import { useLang } from "../i18n/LanguageProvider";
import { activeServices, categoryRoute, useCatalog } from "@/lib/store/catalog";
import { cn } from "@/lib/utils";

/**
 * Every occasion gets its own row of windows — one per section (decor, seating, lighting, photography,
 * photo booths, sound… or the food shelves) — each with its own photo, so visitors see each setup separately.
 */
export function EventWindows() {
  const { t, lang } = useLang();
  const data = useCatalog();
  const services = activeServices(data);
  const cats = data.categories.map((c) => localizeCategory(c, lang));

  return (
    <div className="container-x space-y-16 pt-20 sm:space-y-20">
      {cats.map((c, ci) => {
        const inCat = services.filter((s) => s.categorySlug === c.slug);
        const windows = c.subcategories
          .map((sub) => {
            const items = inCat.filter((s) => s.subcategorySlug === sub.slug);
            const cheapest = items.reduce<(typeof items)[number] | null>((m, s) => (!m || s.startingPrice < m.startingPrice ? s : m), null);
            const img = items.find((s) => s.featured && s.images[0])?.images[0] ?? items.find((s) => s.images[0])?.images[0];
            return { sub, count: items.length, cheapest, img };
          })
          .filter((w) => w.count > 0 && w.img);
        if (!windows.length) return null;
        return (
          <section key={c.slug} aria-labelledby={`win-${c.slug}`}>
            <FadeUp className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
              <div className="min-w-0">
                <p className="font-lcd text-xs tracking-[0.3em] text-muted">{String(ci + 1).padStart(2, "0")} · {t("{n} sections", { n: windows.length })}</p>
                <h2 id={`win-${c.slug}`} className="mt-2 text-3xl sm:text-4xl">{c.name}</h2>
                {c.tagline && <p className="mt-1 max-w-xl text-sm text-ink-soft">{c.tagline}</p>}
              </div>
              <Link href={categoryRoute(c)} className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-brand hover:underline">
                {t("Explore {cat}", { cat: c.name })} <ArrowRight className="h-4 w-4" />
              </Link>
            </FadeUp>

            <Stagger
              as="ul"
              className={cn(
                "scrollbar-none -mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0",
                "sm:grid-cols-3",
                windows.length >= 6 ? "lg:grid-cols-6" : windows.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4",
              )}
            >
              {windows.map(({ sub, count, cheapest, img }) => (
                <StaggerItem as="li" key={sub.slug} className="w-[68%] shrink-0 snap-start min-[480px]:w-[44%] sm:w-auto">
                  <Link
                    href={`/services/${c.slug}?sub=${sub.slug}`}
                    className="group relative flex aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-sand ring-1 ring-line/60 transition-shadow duration-500 hover:shadow-[var(--shadow-lift)]"
                  >
                    <SafeImage src={img!.src} alt={img!.alt} fill sizes="(max-width: 640px) 70vw, (max-width: 1024px) 33vw, 17vw" className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.07]" />
                    <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(5_11_28/0)_40%,rgb(5_11_28/.85))]" />
                    <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-paper/90 text-ink transition-transform duration-500 group-hover:-rotate-45 group-hover:bg-brand group-hover:text-paper">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                    <span className="relative mt-auto block w-full p-4 text-paper">
                      <span className="block font-display text-lg leading-tight sm:text-xl">{sub.name}</span>
                      <span className="mt-1 block text-[0.7rem] text-paper/80">
                        {t("{n} services", { n: count })}
                        {cheapest && ` · ${t("from {price}", { price: formatBDT(cheapest.startingPrice) })} ${t(priceSuffix(cheapest.unit))}`}
                      </span>
                    </span>
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        );
      })}
    </div>
  );
}
