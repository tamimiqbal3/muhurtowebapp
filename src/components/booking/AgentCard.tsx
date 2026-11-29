"use client";

import { Mail, MessageCircle, Phone, UserRoundCheck } from "lucide-react";
import { useT } from "../i18n/LanguageProvider";

/** wa.me needs digits only, with the country code (01XXXXXXXXX → 8801XXXXXXXXX). */
export const whatsappNumber = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("880") ? d : d.startsWith("0") ? `88${d}` : d;
};

/** The agent assigned to an order: name and every way to reach them. */
export function AgentCard({ name, phone, email, code, compact = false }: { name: string; phone?: string | null; email?: string | null; code: string; compact?: boolean }) {
  const t = useT();
  const msg = encodeURIComponent(t("Hello {name}, I have a question about my MUHURTO booking {code}.", { name, code }));
  const btn = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors";
  return (
    <div className={compact ? "rounded-2xl bg-sand/70 p-4" : "rounded-2xl border border-line bg-sand/60 p-5 text-left"}>
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-paper"><UserRoundCheck className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-xs text-muted">{t("Your assigned agent")}</p>
          <p className="truncate text-lg font-semibold">{name}</p>
          {phone && <p className="text-sm text-ink-soft">{phone}</p>}
          {email && <p className="truncate text-sm text-ink-soft">{email}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={`${btn} bg-ink text-paper hover:bg-ink/85`}><Phone className="h-4 w-4" /> {t("Call")}</a>}
        {phone && <a href={`https://wa.me/${whatsappNumber(phone)}?text=${msg}`} target="_blank" rel="noreferrer" className={`${btn} bg-[#25d366] text-[#06321a] hover:brightness-95`}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
        {email && <a href={`mailto:${email}?subject=${encodeURIComponent(`MUHURTO ${code}`)}`} className={`${btn} border border-line bg-paper hover:bg-ink hover:text-paper`}><Mail className="h-4 w-4" /> {t("Email")}</a>}
      </div>
      {!compact && <p className="mt-3 text-xs text-muted">{t("Contact your agent any time about this order. They will also contact you directly.")}</p>}
    </div>
  );
}
