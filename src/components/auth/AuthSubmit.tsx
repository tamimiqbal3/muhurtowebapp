"use client";

import { useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";

/**
 * The sign-in button. Idle: a light streak glides across it now and then; it lifts on hover and a ripple spreads
 * from where it is pressed. Busy: it folds into a circle with a spinning ring. Success: the circle fills and a
 * tick draws itself. Error: it gives a short shake.
 */
export function AuthSubmit({ phase, children, disabled }: { phase: "idle" | "busy" | "error" | "success"; children: ReactNode; disabled?: boolean }) {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const id = useRef(0);
  const round = phase === "busy" || phase === "success";
  return (
    <div className="flex justify-center">
      <motion.button type="submit" disabled={disabled || round}
        className={`auth-submit relative h-12 overflow-hidden rounded-full text-sm font-semibold text-white ${phase === "success" ? "is-done" : ""}`}
        initial={false}
        animate={{ width: round ? 48 : "100%", x: phase === "error" ? [0, -10, 9, -6, 4, 0] : 0 }}
        transition={{ width: { type: "spring", stiffness: 260, damping: 26 }, x: { duration: 0.45 } }}
        whileHover={round ? undefined : { y: -2 }}
        whileTap={round ? undefined : { scale: 0.97 }}
        onPointerDown={(e) => {
          if (round) return;
          const r = e.currentTarget.getBoundingClientRect();
          const rip = { id: ++id.current, x: e.clientX - r.left, y: e.clientY - r.top };
          setRipples((l) => [...l, rip]);
          setTimeout(() => setRipples((l) => l.filter((x) => x.id !== rip.id)), 650);
        }}>
        {ripples.map((r) => <span key={r.id} className="auth-ripple" style={{ left: r.x, top: r.y }} />)}
        <AnimatePresence mode="wait" initial={false}>
          {phase === "busy" ? (
            <motion.span key="spin" className="absolute inset-0 grid place-items-center" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            </motion.span>
          ) : phase === "success" ? (
            <motion.span key="done" className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.1 }} />
              </svg>
            </motion.span>
          ) : (
            <motion.span key="label" className="relative z-[1] inline-flex items-center justify-center gap-2 whitespace-nowrap px-6" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
