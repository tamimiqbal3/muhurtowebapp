import type { ReactNode } from "react";

/**
 * The sign-in / sign-up backdrop: a dark MUHURTO-blue night sky with grain, two tilted orbits, a slowly morphing
 * glass bubble and Muhu Bee floating inside it, plus the welcome copy and a frosted-glass card for the form.
 * Pure CSS animation (see .auth-* in globals.css); everything stops for people who prefer reduced motion.
 */
export function AuthStage({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: string; children: ReactNode }) {
  return (
    <div className="auth-glass relative min-h-screen overflow-hidden">
      <div aria-hidden className="auth-grain" />
      <div className="auth-layout">
        <section className="auth-visual" aria-hidden>
          <div className="auth-orbital" />
          <div className="auth-orbital two" />
          <div className="auth-object">
            <div className="auth-core" />
            <div className="auth-ribbon" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mascot/mehu-bee-logo.webp" alt="" className="auth-bee" />
          </div>
          <i className="auth-spark s1" /><i className="auth-spark s2" /><i className="auth-spark s3" /><i className="auth-spark s4" />
        </section>
        <section className="auth-content">
          <p className="auth-eyebrow">{eyebrow}</p>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-sub">{sub}</p>
          {children}
        </section>
      </div>
    </div>
  );
}
