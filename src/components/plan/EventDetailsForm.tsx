"use client";

import { useCatalog } from "@/lib/store/catalog";
import { THEMES } from "@/lib/planner/constants";
import { localizeCategory, themeName } from "@/data/i18n-data";
import type { CategorySlug } from "@/lib/types";
import { usePlan } from "./PlanProvider";
import { useLang } from "../i18n/LanguageProvider";
import { cn } from "@/lib/utils";

export type FieldErrors = Partial<Record<string, string>>;

/** Red message under an input; empty when the field is valid. */
export function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <span id={`${id}-error`} role="alert" className="field-error">{msg}</span> : null;
}

export const fieldProps = (id: string, errors: FieldErrors | undefined) => ({
  id: `f-${id}`,
  name: id,
  "aria-invalid": errors?.[id] ? true : undefined,
  "aria-describedby": errors?.[id] ? `${id}-error` : undefined,
  className: cn("field", errors?.[id] && "field-invalid"),
});

export function EventDetailsForm({ showVenue = true, showNotes = true, notesLabel, errors, onEdit }: { showVenue?: boolean; showNotes?: boolean; notesLabel?: string; errors?: FieldErrors; onEdit?: (field: string) => void }) {
  const { event, setEvent: set } = usePlan();
  const setEvent: typeof set = (patch) => { Object.keys(patch).forEach((k) => onEdit?.(k)); set(patch); };
  const { t, lang } = useLang();
  const today = new Date().toISOString().slice(0, 10);
  const data = useCatalog();
  const areas = data.locations.filter((l) => l.active);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label>
        <span className="label">{t("Event category")} *</span>
        <select {...fieldProps("categorySlug", errors)} required value={event.categorySlug ?? ""} onChange={(e) => setEvent({ categorySlug: (e.target.value || undefined) as CategorySlug | undefined })}>
          <option value="" disabled>{t("Select a category")}</option>
          {data.categories.map((c) => <option key={c.slug} value={c.slug}>{localizeCategory(c, lang).name}</option>)}
        </select>
        <FieldError id="categorySlug" msg={errors?.categorySlug} />
      </label>
      <label>
        <span className="label">{t("Event date")} *</span>
        <input type="date" {...fieldProps("date", errors)} required min={today} value={event.date ?? ""} onChange={(e) => setEvent({ date: e.target.value })} />
        <FieldError id="date" msg={errors?.date} />
      </label>
      <label>
        <span className="label">{t("Area in Dhaka")} *</span>
        <select {...fieldProps("city", errors)} required value={areas.some((a) => a.name === event.city) ? event.city : ""} onChange={(e) => setEvent({ city: e.target.value })}>
          <option value="" disabled>{t("Select an area")}</option>
          {areas.map((a) => <option key={a.id} value={a.name}>{lang === "bn" ? a.nameBn : a.name}</option>)}
        </select>
        <FieldError id="city" msg={errors?.city} />
      </label>
      <label>
        <span className="label">{t("Expected guests")} *</span>
        <input type="number" {...fieldProps("guests", errors)} required min={1} max={10000} value={event.guests ?? ""} onChange={(e) => setEvent({ guests: e.target.value ? Number(e.target.value) : undefined })} placeholder="150" />
        <FieldError id="guests" msg={errors?.guests} />
      </label>
      {showVenue && (
        <label className="sm:col-span-2">
          <span className="label">{t("Venue / address")} *</span>
          <input {...fieldProps("venue", errors)} required value={event.venue ?? ""} onChange={(e) => setEvent({ venue: e.target.value })} placeholder={t("e.g. Shapla Convention Hall, Road 5")} maxLength={200} />
          <FieldError id="venue" msg={errors?.venue} />
        </label>
      )}
      <label className="sm:col-span-2">
        <span className="label">{t("Preferred theme")}</span>
        <select className="field" value={event.theme ?? ""} onChange={(e) => setEvent({ theme: e.target.value })}>
          <option value="">{t("No preference")}</option>
          {THEMES.map((th) => <option key={th} value={th}>{themeName(th, lang)}</option>)}
        </select>
      </label>
      {showNotes && (
        <label className="sm:col-span-2">
          <span className="label">{notesLabel ?? t("Special instructions")}</span>
          <textarea className="field min-h-28" value={event.notes ?? ""} onChange={(e) => setEvent({ notes: e.target.value })} maxLength={2000} placeholder={t("Rituals, timings, dietary needs, accessibility, vendor access…")} />
        </label>
      )}
    </div>
  );
}
