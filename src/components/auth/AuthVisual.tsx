"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { CalendarCheck2, FileText, ShieldCheck } from "lucide-react";

/**
 * The sign-in scene: Muhu Bee hovering in real 3D depth on MUHURTO's night blue. The honeycomb backdrop, the
 * golden halo, the bee and three small status cards sit on separate depth layers, so the whole scene turns
 * with the pointer like a window into a room. The bee's wing beats on its own layer.
 */
export function AuthVisual({ kicker, headline, cards, compact = false }: {
  kicker?: string; headline?: string; cards?: { title: string; detail: string }[]; compact?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 55, damping: 16 }), sy = useSpring(my, { stiffness: 55, damping: 16 });
  const rotY = useTransform(sx, [-1, 1], [-9, 9]), rotX = useTransform(sy, [-1, 1], [7, -7]);
  const backX = useTransform(sx, [-1, 1], [22, -22]), backY = useTransform(sy, [-1, 1], [16, -16]);
  const beeX = useTransform(sx, [-1, 1], [-16, 16]), beeY = useTransform(sy, [-1, 1], [-10, 10]);

  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      mx.set(Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2))));
      my.set(Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2))));
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [mx, my]);

  const icons: ReactNode[] = [<CalendarCheck2 key="a" className="h-4 w-4" />, <FileText key="b" className="h-4 w-4" />, <ShieldCheck key="c" className="h-4 w-4" />];
  const spots = [
    { cls: "left-[7%] top-[16%]", z: 110, delay: 1.1, float: 6.5 },
    { cls: "right-[6%] top-[30%]", z: 160, delay: 1.3, float: 7.5 },
    { cls: "left-[10%] top-[52%]", z: 70, delay: 1.5, float: 8.5 },
  ];
  const beeW = compact ? "w-[132px]" : "w-[min(58%,360px)]";

  return (
    <div ref={box} className={`relative h-full overflow-hidden [perspective:1300px] ${compact ? "" : "bg-[radial-gradient(120%_90%_at_50%_40%,#0f3d9e_0%,#0a2363_45%,#061334_100%)]"}`}>
      <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX: rotX, rotateY: rotY }}>
        {/* far layer: honeycomb */}
        {!compact && (
          <motion.div aria-hidden className="absolute -inset-16 opacity-[.13]" style={{ x: backX, y: backY, z: -140,
            backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='97' viewBox='0 0 56 97'%3E%3Cpath d='M28 0l28 16.2v32.4L28 64.8 0 48.6V16.2z M28 64.8l28 16.2v32.4' fill='none' stroke='%23f5c84b' stroke-width='1.2'/%3E%3C/svg%3E\")", backgroundSize: "56px 97px" }} />
        )}

        {/* the bee: halo behind, shadow below, flying in then hovering */}
        <div className="absolute inset-0 grid place-items-center [transform-style:preserve-3d]">
          <motion.div className={`relative ${beeW} [transform-style:preserve-3d]`} style={{ x: beeX, y: beeY, z: compact ? 30 : 60 }}
            initial={{ opacity: 0, scale: 0.35, x: 120, y: -140, rotate: 14 }} animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}>
            <div aria-hidden className="absolute left-1/2 top-[44%] -z-10 aspect-square w-[118%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(245_179_1/.42)_0%,rgb(0_190_254/.16)_45%,transparent_70%)] blur-xl" />
            <motion.div animate={{ y: [0, -14, 0], rotate: [-2, 2, -2] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} className="relative">
              {/* wing on its own layer, beating from its root */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <motion.img src="/mascot/mehu-bee-wing.webp" alt="" aria-hidden className="absolute inset-0 h-full w-full" style={{ transformOrigin: "31% 60%" }}
                animate={{ rotate: [0, -9, 0, -6, 0] }} transition={{ duration: 0.5, repeat: Infinity, ease: "easeInOut" }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mascot/mehu-bee-body.webp" alt="Muhu Bee" className="relative block h-auto w-full drop-shadow-[0_26px_30px_rgb(0_0_0/.45)]" />
            </motion.div>
            <motion.div aria-hidden className="mx-auto mt-3 h-4 w-[55%] rounded-[50%] bg-black/40 blur-md" animate={{ scaleX: [1, 0.82, 1], opacity: [0.55, 0.35, 0.55] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} />
          </motion.div>
        </div>

        {/* near layer: status cards */}
        {!compact && cards?.map((c, i) => (
          <motion.div key={c.title} className={`absolute ${spots[i].cls}`} style={{ z: spots[i].z }}
            initial={{ opacity: 0, y: 24, rotateX: -30 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.9, delay: spots[i].delay, ease: [0.22, 1, 0.36, 1] }}>
            <motion.div animate={{ y: [0, -7, 0] }} transition={{ duration: spots[i].float, repeat: Infinity, ease: "easeInOut" }}
              className="flex items-center gap-3 rounded-2xl border border-white/12 bg-[#0b1d4a]/80 px-4 py-3 text-paper shadow-[0_24px_50px_-18px_rgb(0_0_0/.7)] backdrop-blur-md">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f5b301]/15 text-[#f5c84b]">{icons[i]}</span>
              <span className="leading-tight"><span className="block text-sm font-semibold">{c.title}</span><span className="block text-xs text-paper/65">{c.detail}</span></span>
            </motion.div>
          </motion.div>
        ))}

        {!compact && headline && (
          <motion.div className="absolute inset-x-12 bottom-11 text-paper" style={{ z: 40 }}
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-[#f5c84b] uppercase">{kicker}</p>
            <p className="mt-2 max-w-md font-display text-[2.1rem] leading-tight xl:text-[2.4rem]">{headline}</p>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
