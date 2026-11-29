"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PageHero } from "../layout/PageHero";
import { ButtonLink } from "../ui/Button";
import { SectionHeading } from "../ui/misc";
import { ServiceGrid } from "./ServiceGrid";
import { CompositionShowcase } from "./CompositionShowcase";
import { SafeImage } from "../ui/SafeImage";
import { formatBDT } from "@/lib/format";
import { priceSuffix } from "@/lib/pricing";
import { FoodShopSection } from "../food/FoodShopSection";
import { useLang } from "../i18n/LanguageProvider";
import { localizeCategory, localizeService, localizeVendor } from "@/data/i18n-data";
import { activeServices, findCategory, useCatalog } from "@/lib/store/catalog";
import { NotFoundView } from "../ui/NotFoundView";

/** Landing page for one category: its subsections and every item in them (read from the local data store). */
export function CategoryLanding({ slug }: { slug: string }) {
  const { t, lang } = useLang();
  const data = useCatalog();
  const raw = findCategory(data, slug);
  if (!raw) return <NotFoundView />;
  const category = localizeCategory(raw, lang);
  const vendors = data.vendors.map((v) => localizeVendor(v, lang));
  const list = activeServices(data).filter((s) => s.categorySlug === slug).map((s) => localizeService(s, lang));
  const isFood = slug === "food-culinary";

  return (
    <>
      <PageHero
        image={category.hero}
        accent={category.accent}
        crumbs={[{ label: t("Home"), href: "/" }, { label: category.name }]}
        eyebrow={t("{n} services · {m} sections", { n: list.length, m: category.subcategories.length })}
        title={category.name}
        description={category.description}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={`/services/${slug}`} variant="light" size="lg">{t("Browse all {cat} services", { cat: category.name })}</ButtonLink>
          <ButtonLink href="/event-planner" variant="accent" size="lg">{t("Plan with our assistant")} <ArrowRight className="h-4 w-4" /></ButtonLink>
        </div>
      </PageHero>

      {isFood && (
        <div className="container-x pt-14">
          <FoodShopSection services={list} />
        </div>
      )}

      <nav aria-label={t("{cat} sections", { cat: category.name })} className="sticky top-[var(--header-offset)] z-30 border-b border-line bg-ivory/95 backdrop-blur-xl transition-[top] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]">
        <ul className="container-x scrollbar-none flex gap-2 overflow-x-auto py-3">
          {category.subcategories.map((sub) => (
            <li key={sub.slug} className="shrink-0">
              <a href={`#${sub.slug}`} className="inline-flex h-9 items-center rounded-full border border-line bg-paper px-4 text-xs font-semibold text-ink-soft transition hover:border-ink hover:text-ink">
                {sub.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="container-x pt-12">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {category.subcategories.map((sub) => {
            const items = list.filter((s) => s.subcategorySlug === sub.slug);
            const cheapest = items.reduce<(typeof items)[number] | null>((m, x) => (!m || x.startingPrice < m.startingPrice ? x : m), null);
            const img = items.find((x) => x.featured && x.images[0])?.images[0] ?? items.find((x) => x.images[0])?.images[0] ?? category.card;
            return (
              <li key={sub.slug}>
                <a href={`#${sub.slug}`} className="group relative flex aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-sand ring-1 ring-line/60 transition-shadow duration-500 hover:shadow-[var(--shadow-lift)]">
                  {img && <SafeImage src={img.src} alt={img.alt} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 17vw" className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.07]" />}
                  <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(5_11_28/0)_40%,rgb(5_11_28/.85))]" />
                  <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-paper/90 text-ink transition-transform duration-500 group-hover:-rotate-45 group-hover:bg-brand group-hover:text-paper">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                  <span className="relative mt-auto block w-full p-4 text-paper">
                    <span className="block font-display text-lg leading-tight sm:text-xl">{sub.name}</span>
                    <span className="mt-1 block text-[0.7rem] text-paper/80">
                      {t("{n} services", { n: items.length })}
                      {cheapest && ` · ${t("from {price}", { price: formatBDT(cheapest.startingPrice) })} ${t(priceSuffix(cheapest.unit))}`}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      {category.subcategories.map((sub) => {
        const items = list.filter((s) => s.subcategorySlug === sub.slug);
        return (
          <section key={sub.slug} id={sub.slug} className="container-x scroll-mt-36 pt-16">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading title={sub.name} description={sub.description} />
              <ButtonLink href={`/services/${slug}?sub=${sub.slug}`} variant="outline" size="sm">{t("View all {sub}", { sub: sub.name })}</ButtonLink>
            </div>
            {sub.slug === "photography-videography" && items.length > 0 && (
              <CompositionShowcase images={items.map((x) => x.images[0]).filter(Boolean)} />
            )}
            {items.length ? (
              <ServiceGrid services={items} vendors={vendors} />
            ) : (
              <p className="text-sm text-muted">{t("New partners are being onboarded for this section.")} <Link className="text-sindoor underline" href="/contact">{t("Request a quote")}</Link></p>
            )}
          </section>
        );
      })}
    </>
  );
}
