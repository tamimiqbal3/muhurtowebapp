"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

/** The heading and form, swinging into place in 3D (a short, calm entrance). */
export function AuthCard({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: string; children: ReactNode }) {
  return (
    <motion.div className="w-full max-w-[440px] [perspective:1200px]"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <motion.div style={{ transformOrigin: "50% 0%" }}
        initial={{ rotateX: -14, y: 26, opacity: 0 }} animate={{ rotateX: 0, y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
        <p className="text-[0.7rem] font-semibold tracking-[0.18em] text-[#f5c84b] uppercase">{eyebrow}</p>
        <h1 className="mt-2 font-sans text-3xl font-semibold tracking-tight text-paper">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-paper/65">{sub}</p>
        <div className="mt-6">{children}</div>
      </motion.div>
    </motion.div>
  );
}
