"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useT } from "@/components/i18n/LanguageProvider";
import { isStaleVersionError, reloadOnce } from "@/lib/recover";
import { clearCatalogCaches } from "@/lib/store/catalog";
import { reportClientError } from "@/components/RecoveryBoundary";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
    reportClientError(error);
    clearCatalogCaches();
    // Only a tab left open across an update is cured by loading again; never reload for anything else.
    if (isStaleVersionError(error)) reloadOnce();
  }, [error]);
  return (
    <div className="container-x flex min-h-[70vh] flex-col items-center justify-center py-32 text-center">
      <p className="eyebrow">{t("Something went wrong")}</p>
      <h1 className="mt-2 text-4xl sm:text-5xl">{t("We hit an unexpected snag")}</h1>
      <p className="mt-4 max-w-md text-ink-soft">
        {t("Please try again. If it keeps happening, contact our support team.")}
      </p>
      <div className="mt-8 flex gap-3">
        <Button variant="accent" onClick={() => { reset(); window.location.reload(); }}>{t("Try again")}</Button>
        <ButtonLink href="/" variant="outline">{t("Home")}</ButtonLink>
      </div>
    </div>
  );
}
