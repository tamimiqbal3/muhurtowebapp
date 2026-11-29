"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogIn, ShieldCheck } from "lucide-react";
import { lineEstimate, usePlan, usePlanItemName } from "../plan/PlanProvider";
import { EventDetailsForm, FieldError, fieldProps, type FieldErrors } from "../plan/EventDetailsForm";
import { QuantityInput } from "../plan/QuantityInput";
import { useAuth } from "../auth/AuthProvider";
import { useLang } from "../i18n/LanguageProvider";
import { Button, ButtonLink } from "../ui/Button";
import { EmptyState, Notice, Spinner } from "../ui/misc";
import { SafeImage } from "../ui/SafeImage";
import { formatBDT } from "@/lib/format";
import { computeBreakdown, lineAmount } from "@/lib/pricing";
import { demoCreateBooking } from "@/lib/demo/store";
import { bdPhone, email as emailV, futureDate, ValidationError } from "@/lib/validation";
import { getCatalogSnapshot } from "@/lib/store/catalog";
import type { PricedLine } from "@/lib/types";

export function BookingReview() {
  const plan = usePlan();
  const itemName = usePlanItemName();
  const { user, loading, demo } = useAuth();
  const { t } = useLang();
  const router = useRouter();
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [redirecting, setRedirecting] = useState(false);
  const clearField = (k: string) => setErrors((p) => (p[k] ? { ...p, [k]: undefined } : p));

  useEffect(() => {
    if (user) setContact((c) => ({ name: c.name || user.name, phone: c.phone || user.phone || "", email: c.email || user.email }));
  }, [user]);

  // Booking created: stay on a "taking you to payment" screen until checkout opens (never flash "plan is empty").
  if (redirecting)
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center" role="status" aria-live="polite">
        <Spinner />
        <p className="font-display text-2xl">{t("Opening your payment page…")}</p>
        <p className="text-sm text-ink-soft">{t("Your booking is saved. Choose your payment method on the next page.")}</p>
      </div>
    );
  if (!plan.hydrated) return <div className="flex justify-center py-20"><Spinner /></div>;
  if (!plan.items.length)
    return <EmptyState title={t("Your plan is empty")} body={t("Add services from a category, the planner calculator or the Customize page, then come back here to book.")} action={<ButtonLink href="/event-planner" variant="accent">{t("Open the planner")}</ButtonLink>} />;

  /** Demo mode: validate like the server does, then save the booking in this browser. */
  function createDemoBooking(uid: string) {
    const e = plan.event;
    if (!e.categorySlug || !getCatalogSnapshot().categories.some((c) => c.slug === e.categorySlug)) throw new ValidationError("Event category is invalid.");
    const date = futureDate(e.date);
    if (!e.city?.trim() || !getCatalogSnapshot().locations.some((l) => l.active && l.name === e.city)) throw new ValidationError("Please choose an area in Dhaka.");
    if (!e.venue?.trim()) throw new ValidationError("Venue is required.");
    if (!e.guests || e.guests < 1) throw new ValidationError("Guests must be between 1 and 10000.");
    const c = { name: contact.name.trim(), phone: bdPhone(contact.phone), email: emailV(contact.email) };
    if (!c.name) throw new ValidationError("Name is required.");
    const lines: PricedLine[] = plan.items.map((i) => {
      const chosen = i.snapshot.options.filter((o) => i.optionIds.includes(o.id));
      const unitPrice = i.snapshot.price + chosen.reduce((s, o) => s + o.priceDelta, 0);
      return {
        serviceId: i.serviceId, serviceName: i.snapshot.name, categorySlug: i.snapshot.categorySlug, subcategorySlug: i.snapshot.subcategorySlug,
        vendorId: "", vendorName: "", unit: i.snapshot.unit, basePrice: i.snapshot.price, optionIds: chosen.map((o) => o.id), optionLabels: chosen.map((o) => o.label),
        unitPrice, quantity: i.snapshot.unit === "event" ? 1 : i.quantity, lineTotal: lineAmount(i.snapshot.unit, unitPrice, i.quantity),
      };
    });
    const pricing = computeBreakdown(lines.reduce((s, l) => s + l.lineTotal, 0));
    return demoCreateBooking(uid, { contact: c, event: { categorySlug: e.categorySlug, date, city: e.city.trim(), venue: e.venue.trim(), guests: e.guests, theme: e.theme ?? "", notes: e.notes ?? "" }, lines, pricing });
  }

  /** Checks every required field and returns a message per wrong field (same rules as the server). */
  function validate(): FieldErrors {
    const e = plan.event;
    const out: FieldErrors = {};
    const catalog = getCatalogSnapshot();
    const tryV = (k: string, fn: () => unknown) => { try { fn(); } catch (err) { out[k] = t(err instanceof Error ? err.message : "This field is invalid."); } };
    if (!e.categorySlug || !catalog.categories.some((c) => c.slug === e.categorySlug)) out.categorySlug = t("Please choose an event category.");
    if (!e.date) out.date = t("Please choose the event date.");
    else tryV("date", () => futureDate(e.date));
    if (!e.city?.trim() || !catalog.locations.some((l) => l.active && l.name === e.city)) out.city = t("Please choose an area in Dhaka.");
    if (!e.guests || !Number.isInteger(e.guests) || e.guests < 1 || e.guests > 10000) out.guests = t("Guests must be between 1 and 10000.");
    if (!e.venue?.trim()) out.venue = t("Please enter the venue or address.");
    if (!contact.name.trim()) out.name = t("Please enter your full name.");
    else if (contact.name.trim().length < 2) out.name = t("Name is too short.");
    if (!contact.phone.trim()) out.phone = t("Please enter your mobile number.");
    else tryV("phone", () => bdPhone(contact.phone, "Mobile number"));
    if (!contact.email.trim()) out.email = t("Please enter your email address.");
    else tryV("email", () => emailV(contact.email));
    if (!agree) out.agree = t("Please accept the booking terms to continue.");
    return out;
  }

  /** Maps a server error to the field it is about, so that box turns red too. */
  function fieldFor(msg: string): string | null {
    const m = msg.toLowerCase();
    if (m.includes("phone") || m.includes("mobile")) return "phone";
    if (m.includes("email")) return "email";
    if (m.includes("name")) return "name";
    if (m.includes("venue")) return "venue";
    if (m.includes("guest")) return "guests";
    if (m.includes("date")) return "date";
    if (m.includes("area") || m.includes("city")) return "city";
    if (m.includes("category")) return "categorySlug";
    return null;
  }

  function showErrors(found: FieldErrors) {
    setErrors(found);
    const first = ["categorySlug", "date", "city", "guests", "venue", "name", "phone", "email", "agree"].find((k) => found[k]);
    if (first) {
      const el = document.getElementById(`f-${first}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      (el as HTMLInputElement | null)?.focus({ preventScroll: true });
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const found = validate();
    if (Object.values(found).some(Boolean)) {
      showErrors(found);
      setError(t("Please correct the fields highlighted in red."));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      let id: string;
      if (demo && user) id = createDemoBooking(user.uid).id;
      else {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: plan.items.map((i) => ({ serviceId: i.serviceId, quantity: i.quantity, optionIds: i.optionIds })), event: plan.event, contact }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not create the booking.");
        id = data.id;
      }
      setRedirecting(true);
      router.replace(`/checkout?booking=${id}`);
      // The plan is emptied once checkout has opened (this page is unmounted by then).
      setTimeout(() => plan.clear(), 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      const k = fieldFor(msg);
      if (k) showErrors({ [k]: t(msg) });
      setError(t(k ? "Please correct the fields highlighted in red." : msg));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_400px]">
      <div className="space-y-8">
        {!loading && !user && (
          <Notice title={t("Sign in to book")} tone="info">
            {t("Your plan is saved on this device.")} <Link href="/login?next=/booking" className="font-semibold text-sindoor underline">{t("Sign in")}</Link> {t("or")} <Link href="/register?next=/booking" className="font-semibold text-sindoor underline">{t("create an account")}</Link> {t("to confirm your booking and track it from your dashboard.")}
          </Notice>
        )}
        <section className="card p-6">
          <h2 className="text-3xl">{t("Selected services")}</h2>
          <ul className="mt-5 divide-y divide-line">
            {plan.items.map((i) => (
              <li key={i.serviceId} className="flex gap-4 py-4 first:pt-0">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand">{i.snapshot.image && <SafeImage src={i.snapshot.image} alt="" fill sizes="64px" className="object-cover" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <p className="font-semibold">{itemName(i)}</p>
                    <p className="shrink-0 font-semibold">{formatBDT(lineEstimate(i))}</p>
                  </div>
                  <div className="mt-2"><QuantityInput compact value={i.quantity} min={i.snapshot.minQuantity} unit={i.snapshot.unit} onChange={(n) => plan.update(i.serviceId, { quantity: n })} /></div>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/customize" className="mt-2 inline-block text-sm font-semibold text-sindoor hover:underline">{t("Edit plan")}</Link>
        </section>
        <section className="card p-6">
          <h2 className="text-3xl">{t("Event details")}</h2>
          <div className="mt-5"><EventDetailsForm notesLabel={t("Notes for our team")} errors={errors} onEdit={clearField} /></div>
        </section>
        <section className="card p-6">
          <h2 className="text-3xl">{t("Contact details")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">{t("Full name")} *</span><input {...fieldProps("name", errors)} required maxLength={100} value={contact.name} onChange={(e) => { clearField("name"); setContact({ ...contact, name: e.target.value }); }} autoComplete="name" /><FieldError id="name" msg={errors.name} /></label>
            <label><span className="label">{t("Mobile number")} *</span><input {...fieldProps("phone", errors)} required inputMode="tel" placeholder="01XXXXXXXXX" value={contact.phone} onChange={(e) => { clearField("phone"); setContact({ ...contact, phone: e.target.value }); }} autoComplete="tel" /><FieldError id="phone" msg={errors.phone} /></label>
            <label><span className="label">{t("Email")} *</span><input {...fieldProps("email", errors)} type="email" required value={contact.email} onChange={(e) => { clearField("email"); setContact({ ...contact, email: e.target.value }); }} autoComplete="email" /><FieldError id="email" msg={errors.email} /></label>
          </div>
        </section>
      </div>
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card p-6">
          <p className="eyebrow">{t("Booking summary")}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>{t("Services ({n})", { n: plan.items.length })}</dt><dd>{formatBDT(plan.estimate.subtotal)}</dd></div>
            <div className="flex justify-between text-ink-soft"><dt>{t("Platform fee (2%)")}</dt><dd>{formatBDT(plan.estimate.platformFee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold"><dt>{t("Total payable")}</dt><dd>{formatBDT(plan.estimate.total)}</dd></div>
          </dl>
          <p className="mt-2 text-[0.7rem] text-muted">{t("Your total is recalculated from current listing prices when the booking is created.")}</p>
          <label className={`mt-5 flex gap-3 rounded-lg text-xs text-ink-soft ${errors.agree ? "p-2 outline outline-2 outline-[var(--color-danger)]" : ""}`}>
            <input id="f-agree" type="checkbox" aria-invalid={errors.agree ? true : undefined} checked={agree} onChange={(e) => { clearField("agree"); setAgree(e.target.checked); }} className="mt-0.5 h-4 w-4 accent-sindoor" />
            <span>{t("I agree to the Terms & Conditions, including the 2% platform fee and vendor cancellation policies.")} <Link href="/terms" className="underline">{t("Read terms")}</Link></span>
          </label>
          <FieldError id="agree" msg={errors.agree} />
          {error && <Notice tone="warning" className="mt-4">{error}</Notice>}
          {user ? (
            <Button type="submit" variant="accent" size="lg" className="mt-5 w-full" disabled={submitting}>
              {submitting ? <Spinner /> : <>{t("Confirm booking")} <ArrowRight className="h-4 w-4" /></>}
            </Button>
          ) : (
            <ButtonLink href="/login?next=/booking" variant="primary" size="lg" className="mt-5 w-full"><LogIn className="h-4 w-4" /> {t("Sign in to book")}</ButtonLink>
          )}
          <p className="mt-4 flex items-center gap-2 text-xs text-muted"><ShieldCheck className="h-4 w-4 text-success" /> {t("You'll choose how to pay on the next step.")}</p>
        </div>
      </aside>
    </form>
  );
}
