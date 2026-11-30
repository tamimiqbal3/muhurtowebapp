"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { CalendarCheck2, FileText, ShieldCheck } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";

/**
 * The photo side of the sign-in page, given real depth: the photo, the headline and three floating cards sit
 * on different layers in 3D space and turn gently with the pointer (parallax). Calm, slow and subtle.
 */
export function AuthVisual({ src, alt, kicker, headline, cards }: {
  src: string; alt: string; kicker: string; headline: string;
  cards: { title: string; detail: string }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 }), sy = useSpring(my, { stiffness: 60, damping: 18 });
  const rotY = useTransform(sx, [-1, 1], [-5, 5]), rotX = useTransform(sy, [-1, 1], [4, -4]);
  const photoX = useTransform(sx, [-1, 1], [14, -14]), photoY = useTransform(sy, [-1, 1], [10, -10]);

  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mx.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
      my.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
    };
    const leave = () => { mx.set(0); my.set(0); };
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); };
  }, [mx, my]);

  const icons: ReactNode[] = [<CalendarCheck2 key="a" className="h-4 w-4" />, <FileText key="b" className="h-4 w-4" />, <ShieldCheck key="c" className="h-4 w-4" />];
  // where each card floats, and how far "forward" it sits (translateZ)
  const spots = [
    { cls: "left-[9%] top-[17%]", z: 90, delay: 0.55, float: 6.5 },
    { cls: "right-[8%] top-[37%]", z: 140, delay: 0.75, float: 7.5 },
    { cls: "left-[14%] top-[55%]", z: 60, delay: 0.95, float: 8.5 },
  ];

  return (
    <div ref={box} className="relative h-full overflow-hidden bg-ink [perspective:1400px]">
      <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX: rotX, rotateY: rotY }}>
        {/* photo layer: slow push-in plus parallax, pushed back in depth */}
        <motion.div className="absolute -inset-10" style={{ x: photoX, y: photoY, z: -60 }}
          initial={{ scale: 1.14, opacity: 0 }} animate={{ scale: 1.04, opacity: 1 }} transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}>
          <SafeImage src={src} alt={alt} fill priority sizes="55vw" className="object-cover" />
        </motion.div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(6_19_47/.5)_0%,rgb(6_19_47/.25)_38%,rgb(6_19_47/.94)_100%)]" />

        {/* floating cards, each on its own depth layer */}
        {cards.map((c, i) => (
          <motion.div key={c.title} className={`absolute ${spots[i].cls}`} style={{ z: spots[i].z }}
            initial={{ opacity: 0, y: 24, rotateX: -25 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.9, delay: spots[i].delay, ease: [0.22, 1, 0.36, 1] }}>
            <motion.div animate={{ y: [0, -7, 0] }} transition={{ duration: spots[i].float, repeat: Infinity, ease: "easeInOut" }}
              className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/90 px-4 py-3 text-ink shadow-[0_24px_50px_-18px_rgb(0_0_0/.55)] backdrop-blur">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand/10 text-brand">{icons[i]}</span>
              <span className="leading-tight"><span className="block text-sm font-semibold">{c.title}</span><span className="block text-xs text-ink-soft">{c.detail}</span></span>
            </motion.div>
          </motion.div>
        ))}

        {/* headline, slightly forward */}
        <motion.div className="absolute inset-x-12 bottom-12 text-paper" style={{ z: 40 }}
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-paper/70 uppercase">{kicker}</p>
          <p className="mt-3 max-w-md font-display text-4xl leading-tight xl:text-[2.6rem]">{headline}</p>
        </motion.div>
      </motion.div>
    </div>
  );
}
