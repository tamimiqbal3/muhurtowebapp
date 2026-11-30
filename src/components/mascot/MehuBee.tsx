"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { Heart, MessageCircle, Music2, Sparkles, Star, Volume2, VolumeX, X } from "lucide-react";
import { useLang } from "../i18n/LanguageProvider";
import { openShubho } from "../planner/ChatWidget";
import { ART_H, ART_W, BeeRig, EYES, type Param } from "./beeRig";

/*
 * Muhu Bee — the living mascot. The character art is a deformable mesh (see beeRig.ts): its eyes really
 * close, look and widen, the mouth opens and smiles, the head turns on its neck, the body squashes and
 * stretches with spring physics, the antennae wobble and the wing beats. Reactions are choreographed
 * like character animation: anticipation → action → follow-through → settle.
 */

export const NAME = { en: "Muhu Bee", bn: "মুহু বি" };
const BODY = "/mascot/mehu-bee-body.webp";
const WING = "/mascot/mehu-bee-wing.webp";
const FACE = "/mascot/mehu-bee-face.webp";

type Reaction =
  | "boop" | "eyePoke" | "giggle" | "surprised" | "dizzy" | "wink" | "shy" | "tickle" | "jump" | "honey" | "dance"
  | "sneeze" | "spin" | "fly" | "love" | "pet" | "annoyed" | "wake" | "flip";
type Particle = "hearts" | "stars" | "sparkles" | "notes" | "drops" | "pollen" | "text";

const HEAD_TAPS: Reaction[] = ["giggle", "surprised", "dizzy", "wink", "shy", "love"];
const BODY_TAPS: Reaction[] = ["tickle", "jump", "dance", "sneeze", "spin", "fly", "love"];

const LINES: Record<Reaction, [string, string][]> = {
  boop: [["Boop! My nose!", "বুপ! আমার নাক!"], ["Hehe, that's my nose!", "হেহে, ওটা আমার নাক!"]],
  eyePoke: [["Hey! My eye!", "এই! আমার চোখ!"], ["Ow, careful!", "উফ, সাবধানে!"]],
  giggle: [["Hihihi, that tickles!", "হিহিহি, সুড়সুড়ি লাগে!"], ["Not the head, hihi!", "মাথায় না, হিহি!"]],
  surprised: [["Oh! You found me!", "ওহ! আমাকে খুঁজে পেলে!"], ["Whoa!", "আরে!"]],
  dizzy: [["Whoa... everything is spinning", "ওরে... সব ঘুরছে"], ["I see stars!", "চোখে তারা দেখছি!"]],
  wink: [["Psst... you're in the right place", "শশশ... ঠিক জায়গায় এসেছ"], ["Wink!", "চোখ টিপলাম!"]],
  shy: [["Hehe, you're making me shy", "হেহে, লজ্জা লাগছে"], ["Stop it, I'm blushing!", "থামো, গাল লাল হয়ে যাচ্ছে!"]],
  tickle: [["Hahaha! Not my tummy!", "হাহাহা! পেটে না!"], ["Hehe, stop, stop!", "হেহে, থামো থামো!"]],
  jump: [["Yay! Let's celebrate!", "ইয়ে! চলো উদযাপন করি!"], ["Best day ever!", "আজকের দিনটা দারুণ!"]],
  honey: [["Mmm... honey!", "উমম... মধু!"], ["Sweet like your event!", "তোমার অনুষ্ঠানের মতোই মিষ্টি!"]],
  dance: [["Let's dance!", "চলো নাচি!"], ["Holud night moves!", "হলুদের রাতের নাচ!"]],
  sneeze: [["Ah... ah... ACHOO!", "আ... আ... হাঁচ্চু!"], ["Flower pollen, sorry!", "ফুলের রেণু, দুঃখিত!"]],
  spin: [["Wheee!", "উইইই!"], ["One more spin!", "আরেকবার ঘুরি!"]],
  fly: [["Zoom zoom!", "শোঁ শোঁ!"], ["Watch me fly!", "দেখো আমি উড়ছি!"]],
  love: [["I love planning events!", "অনুষ্ঠান সাজাতে আমার দারুণ লাগে!"], ["Sending you love!", "তোমার জন্য ভালোবাসা!"]],
  pet: [["Mmm... that feels nice", "আহ... আরাম লাগছে"], ["More pats please!", "আরও আদর করো!"]],
  annoyed: [["Easy, easy!", "আস্তে, আস্তে!"], ["Hey, gently please!", "এই, একটু আস্তে!"]],
  wake: [["Huh?! I'm awake! I'm awake!", "অ্যাঁ?! আমি জেগে আছি!"]],
  flip: [["Whoaaa... I'm upside down!", "ওরে বাবা... আমি উল্টে গেছি!"], ["Too much spinning! Help!", "এত ঘোরালে! বাঁচাও!"]],
};
const PARTICLE: Partial<Record<Reaction, Particle>> = {
  boop: "sparkles", giggle: "text", surprised: "text", dizzy: "stars", shy: "hearts", tickle: "text", jump: "sparkles", honey: "drops",
  dance: "notes", sneeze: "pollen", spin: "stars", fly: "sparkles", love: "hearts", pet: "hearts", annoyed: "text", wake: "text", flip: "stars",
};
const PARTICLE_TEXT: Partial<Record<Reaction, string>> = { giggle: "hi", tickle: "ha", surprised: "!", annoyed: "!!", wake: "?!" };

const NEUTRAL: Partial<Record<Param, number>> = {
  headRot: 0, headX: 0, headY: 0, turnX: 0, turnY: 0, squint: 0, wide: 0, brow: 0, mouthOpen: 0, smile: 0.15, cheek: 0, squash: 0, belly: 0, ant: 0, lean: 0, blinkL: 0, blinkR: 0, wing: 0,
};

/* ── sounds (synthesized, no files) ───────────────────────────────────────── */
let audio: AudioContext | null = null;
function tone(freq: number, dur: number, o: { type?: OscillatorType; at?: number; to?: number; vol?: number } = {}) {
  try {
    audio = audio ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = audio.currentTime + (o.at ?? 0);
    const osc = audio.createOscillator(), g = audio.createGain();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.1, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  } catch {
    /* no audio */
  }
}
const giggleSound = (n = 5, base = 880) => { for (let i = 0; i < n; i++) tone(base - (i % 2) * 120 - i * 25, 0.07, { at: i * 0.11, type: "triangle", vol: 0.06 }); };
const SOUND: Partial<Record<Reaction | "enter" | "yawn" | "flyIn", () => void>> = {
  flyIn: () => {
    // Wing buzz approaching from far away: gets louder, brighter and a touch higher as it nears (doppler).
    try {
      audio = audio ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const t = audio.currentTime, D = 2.7;
      const osc = audio.createOscillator(), lfo = audio.createOscillator(), lg = audio.createGain(), f = audio.createBiquadFilter(), g = audio.createGain();
      osc.type = "sawtooth"; osc.frequency.setValueAtTime(165, t); osc.frequency.exponentialRampToValueAtTime(215, t + D * 0.85); osc.frequency.exponentialRampToValueAtTime(190, t + D);
      lfo.frequency.value = 38; lg.gain.value = 9; lfo.connect(lg).connect(osc.frequency); // wingbeat flutter
      f.type = "lowpass"; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(2600, t + D * 0.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + D * 0.88); g.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.35);
      osc.connect(f).connect(g).connect(audio.destination);
      osc.start(t); lfo.start(t); osc.stop(t + D + 0.4); lfo.stop(t + D + 0.4);
    } catch { /* no audio */ }
  },
  enter: () => { tone(440, 0.18, { to: 880 }); tone(660, 0.2, { at: 0.15, to: 1320 }); tone(990, 0.3, { at: 0.3, type: "triangle" }); },
  boop: () => tone(900, 0.12, { to: 1400, type: "triangle" }),
  eyePoke: () => tone(500, 0.25, { to: 300, type: "square", vol: 0.05 }),
  giggle: () => giggleSound(6),
  tickle: () => giggleSound(8, 760),
  surprised: () => tone(300, 0.25, { to: 1000 }),
  dizzy: () => tone(700, 1.2, { to: 200, type: "sawtooth", vol: 0.035 }),
  wink: () => tone(1200, 0.08, { type: "triangle" }),
  shy: () => tone(600, 0.35, { to: 450, vol: 0.07 }),
  jump: () => { tone(300, 0.25, { to: 900 }); tone(784, 0.2, { at: 0.35, type: "triangle" }); },
  honey: () => [0, 0.25, 0.5].forEach((at) => tone(260, 0.12, { at, to: 200, vol: 0.06 })),
  dance: () => [0, 0.3, 0.6, 0.9, 1.2, 1.5].forEach((at, i) => tone([392, 494, 587, 494, 659, 784][i], 0.16, { at, type: "triangle" })),
  sneeze: () => { tone(400, 0.7, { to: 800, vol: 0.04 }); tone(220, 0.2, { at: 0.8, type: "square", vol: 0.09 }); },
  spin: () => tone(300, 0.8, { to: 1200, type: "triangle" }),
  fly: () => tone(180, 1.6, { to: 260, type: "sawtooth", vol: 0.03 }),
  love: () => { tone(660, 0.3); tone(880, 0.4, { at: 0.2 }); },
  pet: () => tone(330, 0.7, { to: 300, type: "triangle", vol: 0.06 }),
  annoyed: () => tone(200, 0.35, { type: "square", vol: 0.05 }),
  wake: () => tone(200, 0.2, { to: 900, type: "square", vol: 0.05 }),
  flip: () => { tone(700, 1.1, { to: 180, type: "sawtooth", vol: 0.035 }); tone(220, 0.25, { at: 1.05, to: 120, type: "square", vol: 0.06 }); },
  yawn: () => tone(500, 1.2, { to: 220, vol: 0.05 }),
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(arr: T[], not?: T) => { const p = arr.length > 1 ? arr.filter((x) => x !== not) : arr; return p[Math.floor(Math.random() * p.length)]; };

/* ── particles ──────────────────────────────────────────────────────────── */
function Burst({ kind, text, seed }: { kind: Particle; text?: string; seed: number }) {
  const n = kind === "text" ? 5 : kind === "pollen" ? 14 : 9;
  const items = Array.from({ length: n }, (_, i) => {
    const r = Math.sin(seed * 9301 + i * 49297) * 0.5 + 0.5;
    const angle = (i / n) * Math.PI * 2 + r;
    const dist = 170 + r * 120;
    return { i, x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.8 - (kind === "drops" ? -40 : 60), d: 1.1 + r * 0.6, s: 0.9 + r * 0.6 };
  });
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-[32%] z-10 h-0 w-0 [filter:drop-shadow(0_0_6px_rgb(255_255_255/.9))_drop-shadow(0_2px_4px_rgb(0_0_0/.35))]">
      {items.map((p) => (
        <motion.span key={p.i} className="absolute -translate-x-1/2 -translate-y-1/2" initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
          animate={kind === "drops" ? { x: p.x * 0.6, y: [0, 180 + p.y], scale: p.s, opacity: [1, 1, 0], rotate: 0 } : { x: p.x, y: p.y, scale: p.s, opacity: [0, 1, 1, 0], rotate: kind === "stars" ? 180 : 0 }}
          transition={{ duration: p.d, ease: "easeOut" }}>
          {kind === "hearts" && <Heart className="h-8 w-8 fill-[#ff5d8f] text-white" />}
          {kind === "stars" && <Star className="h-8 w-8 fill-[#ffe066] text-white" />}
          {kind === "sparkles" && <Sparkles className="h-8 w-8 fill-white text-white" />}
          {kind === "notes" && <Music2 className="h-8 w-8 text-[#8fd3ff]" />}
          {kind === "drops" && <span className="block h-5 w-4 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] bg-[linear-gradient(#ffcf4d,#e98b00)]" />}
          {kind === "pollen" && <span className="block h-3 w-3 rounded-full bg-[#fff6c8]" />}
          {kind === "text" && <span className="font-display text-3xl font-bold text-white [text-shadow:0_2px_0_#b86b00]">{text}</span>}
        </motion.span>
      ))}
    </div>
  );
}

function Zzz() {
  return (
    <div aria-hidden className="pointer-events-none absolute right-[8%] top-[6%] z-10">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="absolute font-display text-3xl font-bold text-paper/80" initial={{ opacity: 0, x: 0, y: 0, scale: 0.6 }}
          animate={{ opacity: [0, 1, 0], x: [0, 20 + i * 8], y: [0, -70 - i * 10], scale: [0.6, 1.1] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }}>
          Z
        </motion.span>
      ))}
    </div>
  );
}

/* ── the stage ──────────────────────────────────────────────────────────── */
function Stage({ onClose }: { onClose: () => void }) {
  const { lang } = useLang();
  const bn = lang === "bn";
  const name = bn ? NAME.bn : NAME.en;
  const move = useAnimationControls();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const artRef = useRef<HTMLButtonElement>(null);
  const rig = useRef<BeeRig | null>(null);
  const [glFailed, setGlFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [arrived, setArrived] = useState(false); // the fly-in has finished; everything else starts now
  const intro = useAnimationControls();
  const [sleeping, setSleeping] = useState(false);
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [burst, setBurst] = useState<{ kind: Particle; text?: string; key: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const busy = useRef(false);
  const last = useRef<Reaction | null>(null);
  const taps = useRef<number[]>([]);
  const lastActive = useRef(Date.now());
  const lastPointer = useRef(0);
  const hasPointer = useRef(false);
  const flipDir = useRef(1);
  const reactRef = useRef<((r: Reaction) => Promise<void>) | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; dist: number; petted: boolean; dir: number } | null>(null);
  const sleepingRef = useRef(false);
  const alive = useRef(true);

  const R = () => rig.current;
  const set = (t: Partial<Record<Param, number>>) => R()?.set(t);
  const play = useCallback((k: keyof typeof SOUND) => { if (!mutedRef.current) SOUND[k]?.(); }, []);
  const say = useCallback((r: Reaction) => {
    const lines = LINES[r];
    const [en, b] = lines[Math.floor(Math.random() * lines.length)];
    setBubble({ text: bn ? b : en, key: Date.now() });
  }, [bn]);

  useEffect(() => { try { const m = localStorage.getItem("mehubee:muted") === "1"; setMuted(m); mutedRef.current = m; } catch { /* ignore */ } }, []);

  // Boot the rig.
  useEffect(() => {
    alive.current = true;
    const load = (s: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = s; });
    let r: BeeRig | null = null;
    Promise.all([load(BODY), load(WING)]).then(([b, w]) => {
      if (!alive.current || !canvasRef.current || !overlayRef.current) return;
      try {
        r = new BeeRig(canvasRef.current, overlayRef.current, b, w);
        rig.current = r;
        r.set(NEUTRAL);
        r.wingSpeed = 1;
        r.start();
      } catch {
        setGlFailed(true);
      }
    }).catch(() => setGlFailed(true));
    return () => { alive.current = false; r?.stop(); rig.current = null; };
  }, []);

  // Entrance: Muhu Bee flies in from far away — a small speck high in the distance that swoops toward the
  // screen along a curving path, banking into each turn and growing as it nears (with depth blur that clears
  // as it comes into focus). It brakes, hovers, lands with a squash and only then does everything else start.
  useEffect(() => {
    let off = false;
    busy.current = true;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    void (async () => {
      for (let i = 0; i < 30 && !rig.current && !glFailed; i++) await wait(50); // the rig is usually ready already
      if (off) return;
      const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        await intro.start({ opacity: 1, x: "0vw", y: "0vh", scale: 1, rotate: 0, filter: "blur(0px)", transition: { duration: 0.45 } });
      } else {
        const r = R();
        if (r) r.wingSpeed = 1;
        play("flyIn");
        const D = 2.7;
        // the body pose follows the path: leaning/looking into each turn, eyes fixed ahead, then on the viewer
        const poses: [number, Partial<Record<Param, number>>][] = [
          [0, { lean: -10, headRot: -8, lookX: -0.7, lookY: 0.3, squash: -0.25, smile: 0.2 }],
          [0.32, { lean: 9, headRot: 7, lookX: 0.5, lookY: 0.4, squash: -0.2 }],
          [0.58, { lean: 6, headRot: 4, lookX: 0.2, lookY: 0.1, wide: 0.3 }],
          [0.8, { lean: -4, headRot: -3, lookX: 0, lookY: 0, wide: 0.6, brow: 0.4, squash: -0.45 }], // braking
        ];
        const timers = poses.map(([at, p]) => setTimeout(() => !off && set(p), at * D * 1000));
        await intro.start({
          opacity: [0, 1, 1, 1, 1, 1],
          x: ["34vw", "24vw", "-12vw", "-15vw", "3vw", "0vw"],
          y: ["-34vh", "-28vh", "-14vh", "1vh", "-5vh", "0vh"],
          scale: [0.035, 0.09, 0.26, 0.52, 0.94, 1],
          rotate: [16, 12, -16, -9, 7, 0], // banking
          filter: ["blur(3px)", "blur(2.4px)", "blur(1.4px)", "blur(0.5px)", "blur(0px)", "blur(0px)"],
          transition: { duration: D, times: [0, 0.18, 0.46, 0.68, 0.88, 1], ease: ["easeIn", "easeInOut", "easeInOut", "easeInOut", "easeOut"] },
        });
        timers.forEach(clearTimeout);
      }
      if (off) return;
      // touch-down: squash, settle, look up and smile
      play("enter");
      set({ squash: 0.8, lean: 0, headRot: 0, lookX: 0, lookY: 0, wide: 0 }); R()?.flick(6);
      await wait(180);
      set({ squash: 0, brow: 0.2, smile: 0.9, squint: 0.7, cheek: 0.5 });
      if (R()) R()!.wingSpeed = 0.15;
      setArrived(true);
      await wait(420);
      if (off) return;
      set({ squint: 0, smile: 0.5, brow: 0, cheek: 0 });
      busy.current = false;
      lastActive.current = Date.now();
      setReady(true);
      setBubble({ text: bn ? `হাই! আমি ${NAME.bn}। আমাকে ছুঁয়ে দেখো!` : `Hi! I'm ${NAME.en}. Tap me!`, key: Date.now() });
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Eye contact: wherever the cursor or finger goes on the page, the eyes go there first and the head
  // turns to follow — continuously, every frame, with soft spring lag like a real head.
  useEffect(() => {
    // Circle detector: adds up how far the cursor has travelled around the bee's face. Going back the other
    // way cancels it out, and a pause resets it — so only three real full circles (either direction) count.
    const circle = { total: 0, last: null as number | null, at: 0 };
    const onPtr = (e: PointerEvent) => {
      const el = artRef.current;
      if (el && ready && !busy.current && !sleepingRef.current) {
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width * 0.455, cy = b.top + b.height * 0.39;
        const dx = e.clientX - cx, dy = e.clientY - cy;
        const now = performance.now();
        if (now - circle.at > 1200) { circle.total = 0; circle.last = null; }
        circle.at = now;
        if (Math.hypot(dx, dy) > b.width * 0.12) { // too close to the centre = jitter, not a circle
          const a = Math.atan2(dy, dx);
          if (circle.last !== null) {
            let d = a - circle.last;
            if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
            circle.total += d;
            if (Math.abs(circle.total) >= 6 * Math.PI) {
              flipDir.current = Math.sign(circle.total);
              circle.total = 0; circle.last = null;
              void reactRef.current?.("flip");
            }
          }
          circle.last = a;
        } else circle.last = null;
      } else { circle.total = 0; circle.last = null; }
      pointer.current = { x: e.clientX, y: e.clientY };
      lastPointer.current = Date.now();
      lastActive.current = Date.now(); // someone is moving around — stay awake and keep watching
      if (e.pointerType === "mouse") hasPointer.current = true;
    };
    window.addEventListener("pointermove", onPtr, { passive: true });
    window.addEventListener("pointerdown", onPtr, { passive: true });
    let raf = 0;
    const GAZE_OFF: Partial<Record<Param, number>> = { neckRot: 0, neckX: 0, neckY: 0, eyeLX: 0, eyeLY: 0, eyeRX: 0, eyeRY: 0 };
    let tracking = false;
    const release = (r: BeeRig) => { if (tracking) { tracking = false; r.set(GAZE_OFF); } };
    /** How far an eye/head at (ox, oy) on screen turns toward the cursor: direction is exact; the amount is
     *  the sine of the real viewing angle, as if the cursor sat on a plane `depth` px in front of the face. */
    const aim = (ox: number, oy: number, px: number, py: number, depth: number) => {
      const dx = px - ox, dy = py - oy, d = Math.hypot(dx, dy);
      if (d < 0.5) return { x: 0, y: 0 };
      const amt = d / Math.hypot(d, depth);
      return { x: (dx / d) * amt, y: (dy / d) * amt };
    };
    const follow = () => {
      raf = requestAnimationFrame(follow);
      const el = artRef.current, r = R(), p = pointer.current;
      if (!el || !r) return;
      if (!p || !ready || busy.current || sleepingRef.current) { release(r); return; }
      if (!hasPointer.current && Date.now() - lastPointer.current > 4000) { release(r); return; } // touch: let it glance around
      const b = el.getBoundingClientRect();
      const sx = b.width / ART_W, sy = b.height / ART_H;
      const scr = (x: number, y: number) => [b.left + x * sx, b.top + y * sy] as const;
      // Each eye aims from where it actually sits on screen, so both pupils converge on the cursor.
      const [rX, rY] = scr(EYES[0].cx, EYES[0].cy), [lX, lY] = scr(EYES[1].cx, EYES[1].cy);
      const eR = aim(rX, rY, p.x, p.y, b.width * 0.3), eL = aim(lX, lY, p.x, p.y, b.width * 0.3);
      // The head turns from the point between the eyes, a little less far than the eyes (like a person).
      const h = aim((rX + lX) / 2, (rY + lY) / 2, p.x, p.y, b.width * 0.55);
      tracking = true;
      r.set({
        lookX: 0, lookY: 0,
        eyeRX: eR.x * 1.2, eyeRY: eR.y * 1.15, eyeLX: eL.x * 1.2, eyeLY: eL.y * 1.15,
        turnX: h.x * 1.05, turnY: h.y * 0.95, headRot: 0, headX: 0, headY: 0,
        // the neck turns the head toward the cursor's side with only a slight lean — never a roll that
        // would make it spin when the cursor circles around
        neckRot: h.x * 2.5, neckX: h.x * 5, neckY: h.y * 4,
      });
    };
    raf = requestAnimationFrame(follow);
    return () => { window.removeEventListener("pointermove", onPtr); window.removeEventListener("pointerdown", onPtr); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Life: blinks, glances, curious tilts, yawning and falling asleep when left alone.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let yawned = false;
    const tick = async () => {
      const r = R();
      if (r && ready && !busy.current && !sleepingRef.current) {
        const idle = Date.now() - lastActive.current;
        if (idle > 19000) {
          sleepingRef.current = true;
          setSleeping(true);
          set({ blinkL: 1, blinkR: 1, squint: 0, headRot: -7, headY: 12, mouthOpen: 0.12, smile: 0.25, lookX: 0, lookY: 0.3, wide: 0, brow: 0 });
          r.breath = 2.6; r.breathRate = 0.9; r.wingSpeed = 0;
        } else if (idle > 12000 && !yawned) {
          yawned = true;
          busy.current = true;
          play("yawn");
          set({ mouthOpen: 1, squint: 1, squash: -0.45, brow: 0.6, headRot: -5, headY: -4 });
          await sleep(1300);
          set({ mouthOpen: 0, squint: 0, squash: 0.1, brow: 0, headRot: 0, headY: 0, blinkL: 0.55, blinkR: 0.55 });
          await sleep(500);
          busy.current = false;
        } else {
          if (idle < 12000) yawned = false;
          // a blink (sometimes a double blink)
          // a natural blink: eyelids ease shut, rest a moment, ease open (sometimes twice)
          if (Math.random() < 0.6) {
            set({ blinkL: 1, blinkR: 1 });
            await sleep(230);
            set({ blinkL: 0, blinkR: 0 });
            if (Math.random() < 0.18) { await sleep(380); set({ blinkL: 1, blinkR: 1 }); await sleep(220); set({ blinkL: 0, blinkR: 0 }); }
          }
          // glance around only when there's no cursor to follow (e.g. on a phone after a while)
          if (!hasPointer.current && Date.now() - lastPointer.current > 4000) {
            const lx = (Math.random() * 2 - 1) * 0.8, ly = (Math.random() * 2 - 1) * 0.5;
            set({ lookX: lx, lookY: ly, turnX: lx * 0.7, turnY: ly * 0.6, headRot: lx * 3 + (Math.random() < 0.2 ? (Math.random() < 0.5 ? -6 : 6) : 0), headX: lx * 4 });
          }
        }
      }
      t = setTimeout(tick, 2600 + Math.random() * 2600);
    };
    t = setTimeout(tick, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 2900); return () => clearTimeout(t); }, [bubble]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);

  /* ── choreography ─────────────────────────────────────────────────────── */
  const SCRIPTS: Record<Reaction, () => Promise<void>> = {
    boop: async () => {
      set({ blinkL: 1, blinkR: 1, squash: 0.55, headY: 8, brow: 0.3, lookX: 0, lookY: 0 }); await sleep(130);
      set({ blinkL: 0, blinkR: 0, squash: -0.3, wide: 0.7, mouthOpen: 0.45, smile: 0.7 }); R()?.flick(5); await sleep(380);
      for (let i = 0; i < 4; i++) { set({ headRot: i % 2 ? 4 : -4, mouthOpen: i % 2 ? 0.2 : 0.6, squint: 0.8, wide: 0 }); await sleep(120); }
    },
    eyePoke: async () => {
      set({ blinkR: 1, squint: 0.3, headRot: 7, headX: 6, brow: -0.6, smile: -0.5, squash: 0.25 }); await sleep(800);
      set({ blinkR: 0 }); await sleep(120); set({ blinkL: 1, blinkR: 1 }); await sleep(100); set({ blinkL: 0, blinkR: 0, brow: 0, smile: 0.2 }); await sleep(250);
    },
    giggle: async () => {
      set({ squint: 1, smile: 1, cheek: 0.8, squash: 0.25, headY: 4 }); R()?.flick(4);
      for (let i = 0; i < 7; i++) { set({ mouthOpen: i % 2 ? 0.25 : 0.9, headRot: i % 2 ? 5 : -5, squash: i % 2 ? 0.1 : 0.3 }); await sleep(115); }
    },
    surprised: async () => {
      set({ squash: 0.35, blinkL: 0.6, blinkR: 0.6 }); await sleep(110); // anticipation
      set({ blinkL: 0, blinkR: 0, wide: 1, brow: 1, mouthOpen: 0.7, squash: -0.8 }); R()?.flick(9);
      void move.start({ y: [0, -34, 0], transition: { duration: 0.5, ease: "easeOut" } });
      await sleep(850); set({ squash: 0.3, wide: 0.4 }); await sleep(180);
    },
    dizzy: async () => {
      const t0 = performance.now();
      set({ squint: 0.15, mouthOpen: 0.3, smile: -0.2, brow: 0.3 });
      while (performance.now() - t0 < 1900) {
        const t = (performance.now() - t0) / 1000;
        set({ lookX: Math.cos(t * 11), lookY: Math.sin(t * 11) * 0.7, headRot: Math.sin(t * 5) * 9, lean: Math.sin(t * 3.4) * 4, mouthOpen: 0.25 + Math.sin(t * 7) * 0.15 });
        await sleep(40);
      }
      set({ lean: 0 });
      for (let i = 0; i < 4; i++) { set({ headRot: i % 2 ? 7 : -7 }); await sleep(110); }
    },
    wink: async () => {
      set({ headRot: -6, headX: -5, smile: 1, cheek: 0.5, lookX: 0.3 }); await sleep(160);
      set({ blinkR: 1, squash: 0.15 }); play("wink"); await sleep(650); set({ blinkR: 0, squash: 0 }); await sleep(200);
    },
    shy: async () => {
      set({ lookX: -0.9, lookY: 0.8, headRot: -9, headY: 7, squint: 0.45, smile: 0.75, cheek: 1, squash: 0.25 }); await sleep(900);
      set({ lookX: 0.2, lookY: 0.1 }); await sleep(260); set({ lookX: -0.9, lookY: 0.8 }); await sleep(700); // peeks, then looks away again
    },
    tickle: async () => {
      set({ belly: 1, squash: 0.45, headRot: 8, headY: 12, squint: 1, smile: 1, cheek: 0.7 }); R()?.flick(5);
      for (let i = 0; i < 9; i++) { set({ mouthOpen: i % 2 ? 0.35 : 1, lean: i % 2 ? 3 : -3, squash: i % 2 ? 0.3 : 0.5 }); await sleep(105); }
      set({ belly: 0, lean: 0 });
    },
    jump: async () => {
      set({ squash: 0.75, squint: 0.5, headY: 6 }); await sleep(170); // crouch
      set({ squash: -0.85, squint: 1, smile: 1, mouthOpen: 0.8, headY: -4, cheek: 0.5 }); if (R()) R()!.wingSpeed = 1;
      await move.start({ y: [0, -120], transition: { duration: 0.32, ease: [0.2, 0.8, 0.4, 1] } });
      set({ squash: 0.1 });
      await move.start({ y: [-120, 0], transition: { duration: 0.3, ease: [0.6, 0, 0.9, 0.5] } });
      set({ squash: 0.9, headY: 10 }); R()?.flick(9); await sleep(110); // land
      set({ squash: 0, headY: 0, mouthOpen: 0.3 }); if (R()) R()!.wingSpeed = 0.15; await sleep(500);
    },
    honey: async () => {
      set({ lookX: 0.8, lookY: 1, headRot: 9, headX: 8, smile: 0.5 }); await sleep(450); // looks at the honeycomb
      for (let i = 0; i < 3; i++) { set({ mouthOpen: 0.85, cheek: 0.4, squint: 0.4 }); await sleep(200); set({ mouthOpen: 0.05, cheek: 0.9, squint: 0.85 }); await sleep(230); } // chews
      set({ lookX: 0, lookY: 0, headRot: -3, squint: 1, smile: 1 }); await sleep(600);
    },
    dance: async () => {
      set({ squint: 1, smile: 1, cheek: 0.4 }); if (R()) R()!.wingSpeed = 0.6;
      void move.start({ x: [0, -26, 26, -26, 26, -26, 26, 0], transition: { duration: 1.8, ease: "easeInOut" } });
      for (let i = 0; i < 6; i++) { set({ headRot: i % 2 ? 10 : -10, lean: i % 2 ? -4 : 4, squash: 0.35, mouthOpen: 0.55 }); await sleep(140); set({ squash: -0.2, mouthOpen: 0.2 }); await sleep(160); }
      set({ lean: 0 }); if (R()) R()!.wingSpeed = 0.15;
    },
    sneeze: async () => {
      for (let i = 1; i <= 3; i++) { set({ squash: -0.15 * i, headRot: -2.5 * i, headY: -2 * i, mouthOpen: 0.2 * i, squint: 0.25 * i, brow: 0.25 * i }); await sleep(260); } // ah... ah...
      set({ squash: 0.95, headRot: 11, headY: 12, blinkL: 1, blinkR: 1, mouthOpen: 1, squint: 0, brow: -0.3 }); R()?.flick(12);
      setBurst({ kind: "pollen", key: Date.now() });
      void move.start({ x: [0, 14, 0], transition: { duration: 0.3 } });
      await sleep(260);
      set({ blinkL: 0, blinkR: 0, mouthOpen: 0.1, squash: 0 });
      for (let i = 0; i < 4; i++) { set({ headRot: i % 2 ? 7 : -7 }); await sleep(100); } // shakes it off
    },
    spin: async () => {
      set({ squash: 0.5 }); await sleep(140);
      set({ squash: -0.4, squint: 1, smile: 1, mouthOpen: 0.6 }); if (R()) R()!.wingSpeed = 1;
      await move.start({ rotate: [0, 360], y: [0, -50, 0], transition: { duration: 0.95, ease: [0.65, 0, 0.35, 1] } });
      void move.start({ rotate: 0, transition: { duration: 0 } });
      set({ squash: 0.6 }); await sleep(120); set({ squash: 0 }); if (R()) R()!.wingSpeed = 0.15;
    },
    fly: async () => {
      if (R()) R()!.wingSpeed = 1;
      set({ squint: 0.8, smile: 1, mouthOpen: 0.5, squash: -0.3 });
      await move.start({ x: [0, 140, 0, -140, 0], y: [0, -80, -140, -80, 0], rotate: [0, 14, 0, -14, 0], transition: { duration: 2.2, ease: "easeInOut" } });
      set({ squash: 0.6 }); await sleep(120); set({ squash: 0 }); if (R()) R()!.wingSpeed = 0.15;
    },
    love: async () => {
      set({ cheek: 1, squint: 1, smile: 1, brow: 0.3 });
      for (let i = 0; i < 3; i++) { set({ headRot: i % 2 ? 6 : -6, lean: i % 2 ? 2 : -2 }); await sleep(380); }
      set({ lean: 0 });
    },
    pet: async () => {
      const d = drag.current?.dir ?? 1;
      set({ blinkL: 0.92, blinkR: 0.92, smile: 1, cheek: 1, headRot: 9 * d, lean: 3 * d, squash: 0.15, brow: 0.2 });
      await sleep(1300);
    },
    annoyed: async () => {
      set({ brow: -1, smile: -1, squint: 0.35, mouthOpen: 0.15 });
      for (let i = 0; i < 5; i++) { set({ headRot: i % 2 ? 8 : -8 }); await sleep(90); }
      await sleep(500);
    },
    flip: async () => {
      // Dizzy from the circles → head swirls → tumbles over upside down → hangs there 2 s → rights itself.
      const dir = flipDir.current || 1;
      const r = R();
      set({ turnX: 0, turnY: 0, lookX: 0, lookY: 0, squint: 0.2, wide: 0.4, brow: 0.6, mouthOpen: 0.35, smile: -0.2 });
      for (let i = 0; i < 6; i++) { // eyes roll round and the head wobbles with the spin
        const a = (i / 6) * Math.PI * 2 * dir;
        set({ lookX: Math.cos(a) * 0.9, lookY: Math.sin(a) * 0.9, headRot: Math.cos(a) * 10, headX: Math.cos(a) * 6, headY: Math.sin(a) * 5 });
        await sleep(110);
      }
      set({ headRot: 16 * dir, headX: 10 * dir, squash: 0.45, mouthOpen: 0.8, wide: 1, brow: 1 }); R()?.flick(10);
      await sleep(160);
      if (r) r.wingSpeed = 1;
      set({ squash: -0.35, headRot: 0, headX: 0, headY: 0 });
      await move.start({ rotate: [0, 205 * dir, 180 * dir], y: [0, -70, -20], transition: { duration: 0.85, times: [0, 0.75, 1], ease: "easeInOut" } });
      // upside down for 2 seconds: dazed, eyes wandering, little dangling wobble
      if (r) r.wingSpeed = 0.4;
      set({ squash: 0.25, squint: 0, wide: 0.6, mouthOpen: 0.5, smile: -0.3, brow: 0.8 }); R()?.flick(8);
      setBurst({ kind: "stars", key: Date.now() });
      void move.start({ rotate: [180 * dir, 186 * dir, 174 * dir, 183 * dir, 180 * dir], transition: { duration: 2, ease: "easeInOut" } });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 4 * dir;
        set({ lookX: Math.cos(a) * 0.7, lookY: Math.sin(a) * 0.7, headRot: Math.sin(a) * 4 });
        if (i === 3) { set({ blinkL: 1, blinkR: 1 }); await sleep(180); set({ blinkL: 0, blinkR: 0 }); await sleep(70); }
        else await sleep(250);
      }
      // rights itself, continuing the same way round, and lands with a squash
      set({ squash: -0.4, mouthOpen: 0.4, wide: 0.8, lookX: 0, lookY: 0, headRot: 0 });
      if (r) r.wingSpeed = 1;
      await move.start({ rotate: [180 * dir, 360 * dir], y: [-20, -60, 0], transition: { duration: 0.8, ease: [0.45, 0, 0.3, 1] } });
      void move.start({ rotate: 0, y: 0, transition: { duration: 0 } });
      set({ squash: 0.6, mouthOpen: 0.2, smile: 0.4, wide: 0, brow: 0 }); R()?.flick(6); await sleep(140);
      set({ squash: 0 });
      for (let i = 0; i < 4; i++) { set({ headRot: i % 2 ? 5 : -5 }); await sleep(110); } // shakes off the dizziness
      if (r) r.wingSpeed = 0.15;
    },
    wake: async () => {
      sleepingRef.current = false; setSleeping(false);
      const r = R(); if (r) { r.breath = 1; r.breathRate = 1.6; r.wingSpeed = 1; }
      set({ blinkL: 0, blinkR: 0, wide: 1, brow: 1, mouthOpen: 0.6, squash: -0.7, headRot: 0, headY: 0 }); R()?.flick(12);
      void move.start({ y: [0, -40, 0], transition: { duration: 0.45 } });
      await sleep(600);
      for (let i = 0; i < 3; i++) { set({ lookX: i % 2 ? 0.8 : -0.8 }); await sleep(180); } // looks around, flustered
      if (r) r.wingSpeed = 0.15;
    },
  };

  const react = useCallback(async (r: Reaction) => {
    if (!R()) return;
    busy.current = true;
    last.current = r;
    say(r);
    play(r);
    const k = PARTICLE[r];
    if (k && r !== "sneeze") setBurst({ kind: k, text: PARTICLE_TEXT[r], key: Date.now() });
    try { await SCRIPTS[r](); } finally {
      set(NEUTRAL);
      await sleep(250);
      busy.current = false;
      lastActive.current = Date.now();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, say]);
  useEffect(() => { reactRef.current = react; }, [react]);

  /* ── input ──────────────────────────────────────────────────────────── */
  const artPoint = (cx: number, cy: number) => {
    const r = artRef.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * ART_W, y: ((cy - r.top) / r.height) * ART_H };
  };

  const onTap = (cx: number, cy: number) => {
    lastActive.current = Date.now();
    if (!ready) return;
    if (sleepingRef.current) { void react("wake"); return; }
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    if (taps.current.length >= 5) { taps.current = []; if (!busy.current) void react("annoyed"); return; }
    if (busy.current) return;
    const p = artPoint(cx, cy);
    const near = (x: number, y: number, r: number) => Math.hypot(p.x - x, p.y - y) < r;
    let r: Reaction;
    if (near(307, 372, 34)) r = "boop";
    else if (near(363, 278, 44) || near(219, 390, 46)) r = "eyePoke";
    else if (p.x > 400 && p.y > 560 && p.y < 710) r = "honey";
    else r = pick(p.y < 470 ? HEAD_TAPS : BODY_TAPS, last.current ?? undefined);
    void react(r);
  };

  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.dist += Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (Math.abs(e.clientX - d.x) > 2) d.dir = e.clientX > d.x ? 1 : -1;
    d.x = e.clientX; d.y = e.clientY;
    if (d.dist > 160 && !d.petted && ready && !busy.current) {
      d.petted = true;
      lastActive.current = Date.now();
      if (sleepingRef.current) { void react("wake"); return; }
      void react("pet");
    }
  };
  const onDown = (e: RPointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, dist: 0, petted: false, dir: 1 }; };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.petted || d.dist > 12) return;
    onTap(e.clientX, e.clientY);
  };

  const toggleMute = () => setMuted((m) => { const n = !m; mutedRef.current = n; try { localStorage.setItem("mehubee:muted", n ? "1" : "0"); } catch { /* ignore */ } return n; });

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[140] flex flex-col items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }} onPointerMove={onMove}>
      <motion.div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_45%,#123a8a_0%,#081634_55%,#040a1a_100%)]"
        initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 3, ease: [0.25, 0.1, 0.25, 1] }} />
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]">
        <defs>
          <pattern id="hex" width="56" height="48.5" patternUnits="userSpaceOnUse" patternTransform="scale(1.2)"><path d="M14 0h28l14 24.25L42 48.5H14L0 24.25z" fill="none" stroke="#ffd23f" strokeWidth="1.2" /></pattern>
          <radialGradient id="hexfade"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="hexmask"><rect width="100%" height="100%" fill="url(#hexfade)" /></mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#hex)" mask="url(#hexmask)" />
      </svg>
      <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[46vmin] w-[46vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#ffd23f_0%,rgb(255_170_0/.35)_35%,transparent_70%)]"
        initial={{ scale: 0, opacity: 0 }} animate={arrived ? { scale: [0, 1.25, 0.9], opacity: [0, 1, 0.5] } : { scale: 0, opacity: 0 }} transition={{ duration: 1.4, ease: "easeOut" }} />
      {arrived && [0, 1, 2].map((i) => (
        <motion.div key={i} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[30vmin] w-[30vmin] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#ffd23f]"
          initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 3, opacity: 0 }} transition={{ duration: 1.6, delay: i * 0.28, ease: "easeOut" }} />
      ))}

      <div className="absolute right-4 top-4 z-20 flex gap-2 sm:right-6 sm:top-6">
        <motion.button type="button" initial={{ opacity: 0, scale: 0.6 }} animate={arrived ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }} onClick={toggleMute} aria-label={muted ? (bn ? "শব্দ চালু" : "Sound on") : (bn ? "শব্দ বন্ধ" : "Sound off")} className="grid h-11 w-11 place-items-center rounded-full bg-paper/10 text-paper backdrop-blur hover:bg-paper/20">
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </motion.button>
        <button type="button" onClick={onClose} autoFocus aria-label={bn ? "বন্ধ করুন" : "Close"} className="grid h-11 w-11 place-items-center rounded-full bg-paper/10 text-paper backdrop-blur hover:bg-paper/20"><X className="h-5 w-5" /></button>
      </div>

      <div className="pointer-events-none relative z-20 h-16 w-full max-w-sm px-6">
        <AnimatePresence>
          {bubble && (
            <motion.div key={bubble.key} className="absolute inset-x-6 bottom-0 mx-auto w-fit max-w-full rounded-3xl bg-paper px-5 py-3 text-center text-base font-semibold text-ink shadow-[0_16px_40px_-16px_rgb(0_0_0/.6)]"
              initial={{ opacity: 0, y: 12, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.9 }} transition={{ type: "spring", stiffness: 420, damping: 24 }}>
              {bubble.text}
              <span aria-hidden className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-paper" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* the bee */}
      <motion.div className="relative z-[5] mt-4 will-change-transform"
        initial={{ opacity: 0, x: "34vw", y: "-34vh", scale: 0.035, rotate: 16, filter: "blur(3px)" }}
        animate={intro}>
        <motion.div animate={!arrived ? { y: [0, -14, 0, -9, 0] } : sleeping ? { y: [0, 5, 0] } : { y: [0, -10, 0] }} transition={{ duration: !arrived ? 0.9 : sleeping ? 3.4 : 2.8, repeat: Infinity, ease: "easeInOut" }}>
          <motion.div animate={move}>
            <button ref={artRef} type="button" aria-label={bn ? `${NAME.bn}-কে ছুঁয়ে দেখুন` : `Tap ${NAME.en}`}
              onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={() => (drag.current = null)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const r = artRef.current!.getBoundingClientRect(); onTap(r.left + r.width / 2, r.top + r.height * (Math.random() < 0.5 ? 0.3 : 0.7)); } }}
              className="relative block aspect-[640/855] w-[min(62vw,44vh,340px)] cursor-pointer touch-none select-none outline-none [-webkit-tap-highlight-color:transparent] focus-visible:rounded-[40%] focus-visible:ring-4 focus-visible:ring-[#ffd23f]/60">
              <span aria-hidden className="absolute -bottom-2 left-1/2 h-5 w-2/3 -translate-x-1/2 rounded-[50%] bg-black/40 blur-md" />
              {glFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={BODY} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
              ) : (
                <>
                  <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute" style={{ left: "-21.875%", right: "-21.875%", top: "-16.374%", bottom: "-16.374%", width: "143.75%", height: "132.749%" }} />
                  <canvas ref={overlayRef} aria-hidden className="pointer-events-none absolute" style={{ left: "-21.875%", top: "-16.374%", width: "143.75%", height: "132.749%" }} />
                </>
              )}
            </button>
          </motion.div>
        </motion.div>
        {burst && <Burst key={burst.key} kind={burst.kind} text={burst.text} seed={burst.key} />}
        {sleeping && <Zzz />}
      </motion.div>

      <motion.div className="relative z-20 mt-8 flex flex-col items-center gap-3 px-6 text-center" initial={{ opacity: 0, y: 16 }} animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 16 }} transition={{ duration: 0.5 }}>
        <p className="text-sm text-paper/75">{bn ? "নাক, চোখ, মাথা বা পেটে ট্যাপ করুন, আঙুল বুলিয়ে আদর করুন" : "Tap the nose, eyes, head or tummy, or stroke to pet"}</p>
        <button type="button" onClick={() => { onClose(); setTimeout(openShubho, 350); }} className="inline-flex h-12 items-center gap-2 rounded-full bg-[#ffd23f] px-6 text-sm font-semibold text-[#3a2400] shadow-[0_12px_30px_-12px_rgb(255_200_0/.7)] transition-transform hover:scale-[1.03]">
          <MessageCircle className="h-4 w-4" /> {bn ? `${NAME.bn}-র সাথে চ্যাট করুন` : `Chat with ${NAME.en}`}
        </button>
      </motion.div>
    </motion.div>
  );
}

/** The homepage button that brings Muhu Bee to life. */
export function MehuBeeButton({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { [BODY, WING, FACE].forEach((s) => { const i = new Image(); i.src = s; }); }, []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={`group relative inline-flex h-14 items-center gap-2.5 rounded-full bg-[#ffd23f] py-2 pl-2 pr-6 text-base font-semibold text-[#3a2400] shadow-[0_14px_34px_-14px_rgb(255_200_0/.8)] transition-transform hover:scale-[1.03] ${className}`}>
        <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#ffd23f]/40 [animation-duration:2.4s]" />
        <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#fff3c4]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={FACE} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110" />
        </span>
        {lang === "bn" ? NAME.bn : NAME.en}
      </button>
      {mounted && createPortal(<AnimatePresence>{open && <Stage onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  );
}
