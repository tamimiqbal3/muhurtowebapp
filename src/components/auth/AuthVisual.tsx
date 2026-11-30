"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { CalendarCheck2, FileText, ShieldCheck } from "lucide-react";

/**
 * The sign-in scene: Muhu Bee hovering in real 3D depth on MUHURTO's night blue. The honeycomb backdrop, the
 * golden halo, the bee and three small status cards sit on separate depth layers, so the whole scene turns
 * with the pointer like a window into a room. The bee's wing beats on its own layer.
 */
// fixed positions so the server and browser draw the same thing: [left %, size px, rise s, delay s]
const POLLEN: [number, number, number, number][] = [
  [6, 4, 14, 0], [14, 3, 11, 3], [22, 5, 17, 6], [31, 3, 12, 1.5], [39, 4, 15, 8], [47, 3, 10, 4], [55, 5, 18, 2],
  [63, 3, 13, 7], [71, 4, 16, 0.5], [79, 3, 11, 5], [86, 5, 19, 9], [93, 3, 12, 2.5], [10, 3, 20, 11], [58, 4, 21, 12],
];
// event lights in the distance: [left %, top %, size px, delay s]
const LIGHTS: [number, number, number, number][] = [
  [12, 10, 10, 0], [28, 22, 6, 1.4], [70, 12, 8, 0.7], [86, 26, 12, 2.1], [18, 70, 8, 2.8], [80, 66, 6, 1.1], [52, 6, 6, 3.3], [92, 48, 8, 0.3],
];

export function AuthVisual({ kicker, headline, cards, compact = false }: {
  kicker?: string; headline?: string; cards?: { title: string; detail: string }[]; compact?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(false);
  const calm = useReducedMotion();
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
        {/* far layer: honeycomb drifting slowly, event lights twinkling */}
        {!compact && (
          <motion.div aria-hidden className="absolute -inset-16" style={{ x: backX, y: backY, z: -140 }}>
            <div className="auth-comb absolute inset-0" />
            {LIGHTS.map((l, i) => (
              <span key={i} className="auth-light" style={{ left: `${l[0]}%`, top: `${l[1]}%`, width: l[2], height: l[2], animationDelay: `${l[3]}s` }} />
            ))}
          </motion.div>
        )}
        {/* middle layer: golden pollen rising, and the dotted path Muhu Bee flew in on */}
        <div aria-hidden className="absolute inset-0 overflow-hidden" style={{ transform: "translateZ(-40px)" }}>
          {(compact ? POLLEN.slice(0, 8) : POLLEN).map((p, i) => (
            <span key={i} className="auth-pollen" style={{ left: `${p[0]}%`, width: p[1], height: p[1], animationDuration: `${p[2]}s`, animationDelay: `${p[3]}s` }} />
          ))}
          {!compact && (
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <mask id="auth-trail-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                  <path className="auth-trail-draw" d="M104 4 C 82 10, 92 30, 72 34 S 52 30, 54 44" fill="none" stroke="#fff" strokeWidth="3" pathLength={1} />
                </mask>
              </defs>
              {/* the dotted path draws itself behind the bee as it flies in */}
              <path className="auth-trail" mask="url(#auth-trail-reveal)" d="M104 4 C 82 10, 92 30, 72 34 S 52 30, 54 44" fill="none" stroke="#f5c84b" strokeWidth=".35" strokeLinecap="round" strokeDasharray=".5 1.4" />
            </svg>
          )}
        </div>

        {/* the bee: flies in from far away, then hovers — halo behind, shadow below */}
        <div className="absolute inset-0 grid place-items-center [transform-style:preserve-3d]">
          {/* parallax with the pointer */}
          <motion.div className={`relative ${beeW} [transform-style:preserve-3d]`} style={{ x: beeX, y: beeY, z: compact ? 30 : 60 }}>
            {/* the flight: a speck in the upper right that swoops in along a curve, banking into the turns,
                growing and coming into focus as it approaches, then braking with a little overshoot */}
            <motion.div
              initial={compact || calm ? { opacity: 0, scale: 0.6, y: 20 } : { opacity: 0, x: "70%", y: "-95%", scale: 0.12, rotate: 24, filter: "blur(4px)" }}
              animate={compact || calm ? { opacity: 1, scale: 1, y: 0 } : {
                opacity: [0, 1, 1, 1, 1, 1],
                x: ["70%", "52%", "8%", "-14%", "3%", "0%"],
                y: ["-95%", "-70%", "-42%", "-10%", "-4%", "0%"],
                scale: [0.12, 0.26, 0.5, 0.82, 1.05, 1],
                rotate: [24, 16, -14, -8, 4, 0],
                filter: ["blur(4px)", "blur(3px)", "blur(1.5px)", "blur(.4px)", "blur(0px)", "blur(0px)"],
              }}
              transition={compact || calm ? { duration: 0.8, ease: [0.22, 1, 0.36, 1] } : { duration: 2.6, times: [0, 0.16, 0.45, 0.72, 0.88, 1], ease: "easeInOut" }}
              onAnimationComplete={() => setLanded(true)}>
              <div aria-hidden className={`absolute left-1/2 top-[44%] -z-10 aspect-square w-[118%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(245_179_1/.42)_0%,rgb(0_190_254/.16)_45%,transparent_70%)] blur-xl transition-opacity duration-700 ${landed ? "opacity-100" : "opacity-0"}`} />
              {/* while flying: a fast wing-beat buzz; once landed: a calm hover */}
              <motion.div className="relative"
                animate={landed ? { y: [0, -14, 0], rotate: [-2.5, 2.5, -2.5] } : { y: [0, -4, 0, -3, 0], rotate: [0, 1.5, 0, -1.5, 0] }}
                transition={landed ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.22, repeat: Infinity, ease: "linear" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/mascot/muhu-bee-fly.webp" alt="Muhu Bee" width={613} height={847} draggable={false}
                  className="relative block h-auto w-full select-none drop-shadow-[0_26px_30px_rgb(0_0_0/.45)]" />
              </motion.div>
              <motion.div aria-hidden className="mx-auto mt-3 h-4 w-[55%] rounded-[50%] bg-black/40 blur-md"
                initial={{ opacity: 0 }}
                animate={landed ? { scaleX: [1, 0.82, 1], opacity: [0.55, 0.35, 0.55] } : { opacity: 0 }}
                transition={landed ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }} />
            </motion.div>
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
