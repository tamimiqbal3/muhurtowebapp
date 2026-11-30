"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion, useAnimationControls } from "motion/react";
import { AUTH_EVENT, type AuthPhase } from "./authPhase";

/**
 * The sign-in card is the whole experience: it rises into place in 3D, a light runs around its border, it
 * tilts gently toward the pointer with a moving sheen, its fields arrive one by one — and when sign-in
 * succeeds, the card turns over to reveal the welcome side. On a wrong password it shakes.
 */
export function AuthCard({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: string; children: ReactNode }) {
  const calm = useReducedMotion();
  const [done, setDone] = useState<AuthPhase | null>(null);
  const shake = useAnimationControls();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 18 }), sy = useSpring(my, { stiffness: 120, damping: 18 });
  const rotY = useTransform(sx, [-1, 1], [-4, 4]), rotX = useTransform(sy, [-1, 1], [3.5, -3.5]);
  const glare = useTransform([sx, sy], ([x, y]: number[]) => `radial-gradient(420px circle at ${50 + x * 40}% ${50 + y * 50}%, rgb(255 255 255 / .08), transparent 60%)`);

  useEffect(() => {
    const on = (e: Event) => {
      const p = (e as CustomEvent<AuthPhase>).detail;
      if (p.phase === "success") setTimeout(() => setDone(p), 650); // let the button finish its tick first
      if (p.phase === "error") void shake.start({ x: [0, -12, 10, -7, 4, 0], transition: { duration: 0.5 } });
    };
    window.addEventListener(AUTH_EVENT, on);
    return () => window.removeEventListener(AUTH_EVENT, on);
  }, [shake]);

  return (
    <div className="w-full max-w-[440px] [perspective:1400px]"
      onPointerMove={(e) => {
        if (calm) return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        my.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onPointerLeave={() => { mx.set(0); my.set(0); }}>
      <motion.div animate={shake}>
        <motion.div className="relative [transform-style:preserve-3d]"
          style={{ rotateX: calm ? 0 : rotX, rotateY: calm ? 0 : rotY }}
          initial={calm ? { opacity: 0 } : { opacity: 0, y: 48, rotateX: 22, scale: 0.94, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}>
          {/* the card turns over on success */}
          <motion.div className="relative [transform-style:preserve-3d]" animate={{ rotateY: done ? 180 : 0 }} transition={{ duration: 0.9, ease: [0.65, 0, 0.35, 1] }}>
            {/* front */}
            <div className="auth-shell [backface-visibility:hidden]">
              <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glare }} />
              <div className="relative px-6 pb-7 pt-8 sm:px-9">
                <div className="auth-stagger text-center">
                  <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-[#f5c84b] uppercase">{eyebrow}</p>
                  <h1 className="mt-2 font-sans text-[1.7rem] font-semibold tracking-tight text-white">{title}</h1>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-white/60">{sub}</p>
                </div>
                <div className="mt-6">{children}</div>
              </div>
            </div>
            {/* back: welcome */}
            <div className="auth-shell absolute inset-0 grid place-items-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
              {done && (
                <div className="px-8 text-center">
                  <motion.div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#16a34a] text-white shadow-[0_0_0_10px_rgb(22_163_74/.15),0_0_50px_rgb(22_163_74/.45)]"
                    initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.55 }}>
                    <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.85 }} />
                    </svg>
                  </motion.div>
                  <motion.p className="mt-6 text-2xl font-semibold text-white" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>{done.title}</motion.p>
                  <motion.p className="mt-2 text-sm text-white/60" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05 }}>{done.sub}</motion.p>
                  <motion.div className="mx-auto mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
                    <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,#00befe,#f5c84b)]" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 1.1, delay: 1.1, ease: "easeInOut" }} />
                  </motion.div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
