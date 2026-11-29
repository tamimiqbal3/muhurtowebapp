"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls, useMotionValue, useSpring } from "motion/react";
import { Heart, MessageCircle, Music2, Sparkles, Star, Volume2, VolumeX, X } from "lucide-react";
import { useLang } from "../i18n/LanguageProvider";
import { openShubho } from "../planner/ChatWidget";

/*
 * Muhurto — the living mascot. Two layers cut from the character art (body + wing) are animated
 * separately: the wing flaps, the eyes blink (painted eyelids), the whole bee floats, leans toward the
 * pointer and reacts differently to every tap, stroke, rapid tapping or being left alone.
 */

const BODY = "/mascot/muhurto-body.webp";
const WING = "/mascot/muhurto-wing.webp";

type Reaction = "happy" | "spin" | "giggle" | "honey" | "dizzy" | "shy" | "dance" | "surprised" | "fly" | "love" | "wink" | "sneeze" | "pet" | "wake" | "easy";
type Particle = "hearts" | "stars" | "sparkles" | "notes" | "drops" | "pollen" | "text";

const HEAD_TAPS: Reaction[] = ["giggle", "dizzy", "surprised", "wink", "shy"];
const BODY_TAPS: Reaction[] = ["happy", "honey", "dance", "spin", "love", "sneeze", "fly"];

const LINES: Record<Reaction, [string, string][]> = {
  happy: [["Yay! Let's celebrate!", "ইয়ে! চলো উদযাপন করি!"], ["Best day ever!", "আজকের দিনটা দারুণ!"]],
  spin: [["Wheee!", "উইইই!"], ["One more spin!", "আরেকবার ঘুরি!"]],
  giggle: [["Hihihi, that tickles!", "হিহিহি, সুড়সুড়ি লাগে!"], ["Not the head, hihi!", "মাথায় না, হিহি!"]],
  honey: [["Yum, honey!", "মধু! ইয়াম!"], ["Sweet like your event!", "তোমার অনুষ্ঠানের মতোই মিষ্টি!"]],
  dizzy: [["Whoa... the room is spinning", "ওরে... মাথা ঘুরছে"], ["Too many stars!", "চোখে তারা দেখছি!"]],
  shy: [["Hehe, you're making me shy", "হেহে, লজ্জা লাগছে"], ["Stop it, I'm blushing!", "থামো, গাল লাল হয়ে যাচ্ছে!"]],
  dance: [["Let's dance!", "চলো নাচি!"], ["Holud night moves!", "হলুদের রাতের নাচ!"]],
  surprised: [["Oh! You found me!", "ওহ! আমাকে খুঁজে পেলে!"], ["Whoa!", "আরে!"]],
  fly: [["Zoom zoom!", "শোঁ শোঁ!"], ["Watch me fly!", "দেখো আমি উড়ছি!"]],
  love: [["I love planning events!", "অনুষ্ঠান সাজাতে আমার দারুণ লাগে!"], ["Sending you love!", "তোমার জন্য ভালোবাসা!"]],
  wink: [["Psst... great choice coming here", "শশশ... ঠিক জায়গায় এসেছ"], ["Wink!", "চোখ টিপলাম!"]],
  sneeze: [["Achoo! Flower pollen!", "হাঁচ্চু! ফুলের রেণু!"], ["Bless me!", "আলহামদুলিল্লাহ!"]],
  pet: [["Mmm... that feels nice", "আহ... আরাম লাগছে"], ["More pats please!", "আরও আদর করো!"]],
  wake: [["Huh?! I'm awake! I'm awake!", "অ্যাঁ?! আমি জেগে আছি!"]],
  easy: [["Easy, easy!", "আস্তে, আস্তে!"]],
};

const PARTICLE: Record<Reaction, Particle> = {
  happy: "sparkles", spin: "stars", giggle: "text", honey: "drops", dizzy: "stars", shy: "hearts", dance: "notes",
  surprised: "text", fly: "sparkles", love: "hearts", wink: "sparkles", sneeze: "pollen", pet: "hearts", wake: "text", easy: "text",
};
const PARTICLE_TEXT: Partial<Record<Reaction, string>> = { giggle: "ha", surprised: "!", wake: "?!", easy: "!!" };

/** Keyframes for the bee per reaction. */
const MOVES: Record<Reaction, Record<string, unknown>> = {
  happy: { y: [0, -90, 0, -26, 0], scaleY: [1, 1.07, 0.9, 1.03, 1], scaleX: [1, 0.95, 1.1, 0.98, 1], rotate: 0, x: 0, transition: { duration: 1.1, ease: "easeOut" } },
  spin: { rotate: [0, 360], y: [0, -60, 0], x: 0, transition: { duration: 1, ease: [0.65, 0, 0.35, 1] } },
  giggle: { x: [0, -12, 12, -10, 10, -6, 6, 0], rotate: [0, -6, 6, -5, 5, -3, 3, 0], y: 0, transition: { duration: 0.9 } },
  honey: { rotate: [0, 9, 9, 0], y: [0, 8, 8, 0], x: 0, transition: { duration: 1.5, times: [0, 0.2, 0.8, 1] } },
  dizzy: { rotate: [0, -14, 12, -10, 8, -5, 0], x: [0, -14, 14, -10, 8, -4, 0], y: 0, transition: { duration: 1.8 } },
  shy: { scale: [1, 0.86, 0.86, 1], y: [0, 14, 14, 0], rotate: [0, -6, -6, 0], x: 0, transition: { duration: 1.7, times: [0, 0.2, 0.8, 1] } },
  dance: { x: [0, -30, 30, -30, 30, 0], rotate: [0, -12, 12, -12, 12, 0], y: [0, -20, 0, -20, 0, 0], transition: { duration: 1.6 } },
  surprised: { scaleY: [1, 1.17, 1.17, 1], scaleX: [1, 0.9, 0.9, 1], y: [0, -26, -26, 0], rotate: 0, x: 0, transition: { duration: 1, times: [0, 0.15, 0.7, 1] } },
  fly: { x: [0, 130, 0, -130, 0], y: [0, -70, -130, -70, 0], rotate: [0, 16, 0, -16, 0], transition: { duration: 2.1, ease: "easeInOut" } },
  love: { scale: [1, 1.12, 1, 1.12, 1], rotate: 0, x: 0, y: 0, transition: { duration: 1.2 } },
  wink: { rotate: [0, -5, 0], x: 0, y: 0, transition: { duration: 0.9 } },
  sneeze: { scale: [1, 1.06, 0.9, 1.02, 1], y: [0, -6, 12, 0, 0], rotate: [0, -4, 6, 0, 0], x: 0, transition: { duration: 1, times: [0, 0.4, 0.55, 0.75, 1] } },
  pet: { scaleX: [1, 1.06, 1, 1.04, 1], scaleY: [1, 0.95, 1, 0.97, 1], rotate: 0, x: 0, y: 0, transition: { duration: 1.4 } },
  wake: { y: [0, -50, 0], rotate: [0, -8, 8, 0], x: 0, transition: { duration: 0.8 } },
  easy: { x: [0, -16, 16, -16, 16, 0], rotate: 0, y: 0, transition: { duration: 0.6 } },
};

/* ── tiny synthesized sounds (no audio files) ─────────────────────────────── */
let audio: AudioContext | null = null;
function tone(freq: number, dur: number, opts: { type?: OscillatorType; at?: number; to?: number; vol?: number } = {}) {
  try {
    audio = audio ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = audio.currentTime + (opts.at ?? 0);
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = opts.type ?? "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  } catch {
    /* audio unavailable */
  }
}
const SOUND: Partial<Record<Reaction | "enter", () => void>> = {
  enter: () => { tone(440, 0.18, { to: 880 }); tone(660, 0.2, { at: 0.15, to: 1320 }); tone(990, 0.3, { at: 0.3, type: "triangle" }); },
  happy: () => { tone(523, 0.12); tone(659, 0.12, { at: 0.1 }); tone(784, 0.2, { at: 0.2 }); },
  spin: () => tone(300, 0.7, { to: 1200, type: "triangle" }),
  giggle: () => [0, 0.09, 0.18, 0.27].forEach((at, i) => tone(900 - i * 60, 0.07, { at, type: "square", vol: 0.05 })),
  honey: () => { tone(400, 0.15, { to: 300 }); tone(500, 0.2, { at: 0.2, to: 700 }); },
  dizzy: () => tone(700, 1, { to: 200, type: "sawtooth", vol: 0.04 }),
  shy: () => tone(600, 0.35, { to: 450, vol: 0.08 }),
  dance: () => [0, 0.2, 0.4, 0.6].forEach((at, i) => tone([392, 494, 587, 784][i], 0.15, { at, type: "triangle" })),
  surprised: () => tone(300, 0.25, { to: 1000 }),
  fly: () => tone(180, 1.2, { to: 260, type: "sawtooth", vol: 0.035 }),
  love: () => { tone(660, 0.3); tone(880, 0.4, { at: 0.2 }); },
  wink: () => tone(1200, 0.08, { type: "triangle" }),
  sneeze: () => { tone(500, 0.25, { to: 900, vol: 0.06 }); tone(250, 0.15, { at: 0.35, type: "square", vol: 0.08 }); },
  pet: () => tone(330, 0.6, { to: 300, type: "triangle", vol: 0.07 }),
  wake: () => tone(200, 0.2, { to: 900, type: "square", vol: 0.06 }),
  easy: () => tone(220, 0.3, { type: "square", vol: 0.06 }),
};

const pick = <T,>(arr: T[], not?: T) => {
  const pool = arr.length > 1 ? arr.filter((x) => x !== not) : arr;
  return pool[Math.floor(Math.random() * pool.length)];
};

/* ── particles ─────────────────────────────────────────────────────────────── */
function Burst({ kind, text, seed }: { kind: Particle; text?: string; seed: number }) {
  const n = kind === "text" ? 5 : kind === "pollen" ? 14 : 9;
  const items = Array.from({ length: n }, (_, i) => {
    const r = Math.sin(seed * 9301 + i * 49297) * 0.5 + 0.5;
    const angle = (i / n) * Math.PI * 2 + r;
    const dist = 90 + r * 90;
    return { i, x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.75 - (kind === "drops" ? -60 : 40), d: 0.9 + r * 0.6, s: 0.7 + r * 0.7 };
  });
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-[38%] h-0 w-0">
      {items.map((p) => (
        <motion.span
          key={p.i}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
          animate={kind === "drops" ? { x: p.x * 0.5, y: [0, 140 + p.y], scale: p.s, opacity: [1, 1, 0], rotate: 0 } : { x: p.x, y: p.y, scale: p.s, opacity: [1, 1, 0], rotate: kind === "stars" ? 180 : 0 }}
          transition={{ duration: p.d, ease: "easeOut" }}
        >
          {kind === "hearts" && <Heart className="h-7 w-7 fill-[#ff5d8f] text-[#ff5d8f]" />}
          {kind === "stars" && <Star className="h-7 w-7 fill-[#ffd23f] text-[#f5a400]" />}
          {kind === "sparkles" && <Sparkles className="h-7 w-7 text-[#ffd23f]" />}
          {kind === "notes" && <Music2 className="h-7 w-7 text-[#5ab8ff]" />}
          {kind === "drops" && <span className="block h-5 w-4 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] bg-[linear-gradient(#ffcf4d,#e98b00)]" />}
          {kind === "pollen" && <span className="block h-2.5 w-2.5 rounded-full bg-[#ffe27a]" />}
          {kind === "text" && <span className="font-display text-2xl font-bold text-[#ffd23f] [text-shadow:0_2px_0_#b86b00]">{text}</span>}
        </motion.span>
      ))}
    </div>
  );
}

/* ── the stage ─────────────────────────────────────────────────────────────── */
function Stage({ onClose }: { onClose: () => void }) {
  const { lang } = useLang();
  const bn = lang === "bn";
  const controls = useAnimationControls();
  const [ready, setReady] = useState(false);
  const [eyes, setEyes] = useState<"open" | "closed" | "wink">("open");
  const [wingFast, setWingFast] = useState(true);
  const [blush, setBlush] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [burst, setBurst] = useState<{ kind: Particle; text?: string; key: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const last = useRef<Reaction | null>(null);
  const busy = useRef(false);
  const taps = useRef<number[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drag = useRef<{ x: number; y: number; dist: number; petted: boolean } | null>(null);
  const beeRef = useRef<HTMLButtonElement>(null);

  // Lean toward the pointer.
  const tiltR = useMotionValue(0);
  const tiltX = useMotionValue(0);
  const rotate = useSpring(tiltR, { stiffness: 80, damping: 14 });
  const shiftX = useSpring(tiltX, { stiffness: 80, damping: 14 });

  useEffect(() => {
    try { setMuted(localStorage.getItem("muhurto:muted") === "1"); } catch { /* ignore */ }
  }, []);
  const play = useCallback((k: Reaction | "enter") => { if (!muted) SOUND[k]?.(); }, [muted]);

  const say = useCallback((r: Reaction) => {
    const lines = LINES[r];
    const [en, b] = lines[Math.floor(Math.random() * lines.length)];
    setBubble({ text: bn ? b : en, key: Date.now() });
  }, [bn]);

  const armIdle = useCallback(() => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(() => { setSleeping(true); setEyes("closed"); setWingFast(false); setBubble({ text: bn ? "জ়্জ়্জ়্..." : "Zzz...", key: Date.now() }); }, 15000);
  }, [bn]);

  // Entrance, then a hello.
  useEffect(() => {
    play("enter");
    const t1 = setTimeout(() => { setWingFast(false); setReady(true); setBubble({ text: bn ? "হাই! আমি মুহূর্ত। আমাকে ছুঁয়ে দেখো!" : "Hi! I'm Muhurto. Tap me!", key: Date.now() }); armIdle(); }, 1900);
    return () => { clearTimeout(t1); if (idle.current) clearTimeout(idle.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Blinking (paused while a reaction controls the eyes or while asleep).
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setEyes((e) => (e === "open" ? "closed" : e));
        setTimeout(() => setEyes((e) => (e === "closed" && !busy.current ? "open" : e)), 140);
        if (Math.random() < 0.25) setTimeout(() => { setEyes((e) => (e === "open" ? "closed" : e)); setTimeout(() => setEyes((e) => (e === "closed" && !busy.current ? "open" : e)), 120); }, 320);
        loop();
      }, 2200 + Math.random() * 2600);
    };
    loop();
    return () => clearTimeout(t);
  }, []);

  // Bubble auto-hide.
  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 2800);
    return () => clearTimeout(t);
  }, [bubble]);

  // Esc closes; lock page scroll while open.
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);

  const react = useCallback(async (r: Reaction) => {
    busy.current = true;
    last.current = r;
    say(r);
    play(r);
    setBurst({ kind: PARTICLE[r], text: PARTICLE_TEXT[r], key: Date.now() });
    if (r === "wink") setEyes("wink");
    if (r === "shy" || r === "pet" || r === "love" || r === "happy") setEyes("closed");
    if (r === "shy" || r === "love" || r === "pet") setBlush(true);
    if (["fly", "happy", "spin", "wake", "dance", "surprised"].includes(r)) setWingFast(true);
    await controls.start(MOVES[r] as Parameters<typeof controls.start>[0]);
    setEyes("open");
    setBlush(false);
    setWingFast(false);
    busy.current = false;
    armIdle();
  }, [armIdle, controls, play, say]);

  const tap = (headHit: boolean) => {
    if (!ready) return;
    if (sleeping) { setSleeping(false); setEyes("open"); void react("wake"); return; }
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    if (taps.current.length >= 5) { taps.current = []; void react("easy"); return; }
    if (busy.current) return;
    void react(pick(headHit ? HEAD_TAPS : BODY_TAPS, last.current ?? undefined));
  };

  const onDown = (e: RPointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, dist: 0, petted: false }; };
  const onMove = (e: RPointerEvent) => {
    const r = beeRef.current?.getBoundingClientRect();
    if (r) {
      const cx = r.left + r.width / 2;
      tiltR.set(Math.max(-8, Math.min(8, (e.clientX - cx) / 40)));
      tiltX.set(Math.max(-14, Math.min(14, (e.clientX - cx) / 30)));
    }
    const d = drag.current;
    if (!d) return;
    d.dist += Math.hypot(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX; d.y = e.clientY;
    if (d.dist > 160 && !d.petted && ready && !busy.current) {
      d.petted = true;
      if (sleeping) { setSleeping(false); }
      void react("pet");
    }
  };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.petted || d.dist > 12) return;
    const r = beeRef.current?.getBoundingClientRect();
    tap(Boolean(r && e.clientY < r.top + r.height * 0.5));
  };

  const toggleMute = () => setMuted((m) => { try { localStorage.setItem("muhurto:muted", m ? "0" : "1"); } catch { /* ignore */ } return !m; });

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={bn ? "মুহূর্ত" : "Muhurto"}
      className="fixed inset-0 z-[140] flex flex-col items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onPointerMove={onMove}
    >
      {/* backdrop: night sky with a honeycomb glow */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_45%,#123a8a_0%,#081634_55%,#040a1a_100%)]" onClick={onClose} />
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]">
        <defs>
          <pattern id="hex" width="56" height="48.5" patternUnits="userSpaceOnUse" patternTransform="scale(1.2)">
            <path d="M14 0h28l14 24.25L42 48.5H14L0 24.25z" fill="none" stroke="#ffd23f" strokeWidth="1.2" />
          </pattern>
          <radialGradient id="hexfade"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="hexmask"><rect width="100%" height="100%" fill="url(#hexfade)" /></mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#hex)" mask="url(#hexmask)" />
      </svg>

      {/* entrance: glow orb + rings */}
      <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[46vmin] w-[46vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#ffd23f_0%,rgb(255_170_0/.35)_35%,transparent_70%)]"
        initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.25, 0.9], opacity: [0, 1, 0.55] }} transition={{ duration: 1.4, ease: "easeOut" }} />
      {[0, 1, 2].map((i) => (
        <motion.div key={i} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[30vmin] w-[30vmin] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#ffd23f]"
          initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 3, opacity: 0 }} transition={{ duration: 1.6, delay: 0.25 + i * 0.28, ease: "easeOut" }} />
      ))}

      {/* top controls */}
      <div className="absolute right-4 top-4 z-10 flex gap-2 sm:right-6 sm:top-6">
        <button type="button" onClick={toggleMute} aria-label={muted ? (bn ? "শব্দ চালু" : "Sound on") : (bn ? "শব্দ বন্ধ" : "Sound off")} className="grid h-11 w-11 place-items-center rounded-full bg-paper/10 text-paper backdrop-blur hover:bg-paper/20">
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
        <button type="button" onClick={onClose} autoFocus aria-label={bn ? "বন্ধ করুন" : "Close"} className="grid h-11 w-11 place-items-center rounded-full bg-paper/10 text-paper backdrop-blur hover:bg-paper/20">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* speech bubble */}
      <div className="pointer-events-none relative z-10 h-20 w-full max-w-sm px-6">
        <AnimatePresence mode="wait">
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
      <motion.div className="relative z-[5] mt-3" style={{ rotate, x: shiftX }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.15, y: 220, rotate: -35, filter: "blur(14px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 0, filter: "blur(0px)" }}
          transition={{ type: "spring", stiffness: 70, damping: 11, mass: 1.1, delay: 0.35 }}
        >
          {/* idle float / breathing */}
          <motion.div animate={sleeping ? { y: [0, 6, 0], scale: [1, 1.025, 1] } : { y: [0, -12, 0] }} transition={{ duration: sleeping ? 3.2 : 2.6, repeat: Infinity, ease: "easeInOut" }}>
            <motion.div animate={controls}>
              <button
                ref={beeRef}
                type="button"
                aria-label={bn ? "মুহূর্তকে ছুঁয়ে দেখুন" : "Tap Muhurto"}
                onPointerDown={onDown}
                onPointerUp={onUp}
                onPointerLeave={() => (drag.current = null)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(Math.random() < 0.5); } }}
                className="relative block aspect-[640/855] w-[min(68vw,46vh,360px)] cursor-pointer touch-none select-none outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-4 focus-visible:ring-[#ffd23f]/60 focus-visible:rounded-[40%]"
              >
                {/* soft ground shadow */}
                <span aria-hidden className="absolute -bottom-3 left-1/2 h-5 w-2/3 -translate-x-1/2 rounded-[50%] bg-black/40 blur-md" />
                {/* wing (behind the body) */}
                <motion.img
                  src={WING}
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full"
                  style={{ transformOrigin: "30.9% 60.2%" }}
                  animate={{ rotate: wingFast ? [0, -22, 0] : [0, -10, 0], scaleX: wingFast ? [1, 0.82, 1] : [1, 0.94, 1] }}
                  transition={{ duration: wingFast ? 0.09 : 0.55, repeat: Infinity, ease: "easeInOut" }}
                />
                {/* body */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={BODY} alt="" draggable={false} className="absolute inset-0 h-full w-full drop-shadow-[0_18px_30px_rgb(255_170_0/.25)]" />
                {/* blush */}
                <motion.span aria-hidden className="absolute left-[58%] top-[41%] h-[8%] w-[12%] rounded-full bg-[#ff6f8e] blur-md" animate={{ opacity: blush ? 0.7 : 0 }} />
                <motion.span aria-hidden className="absolute left-[24%] top-[48%] h-[7%] w-[11%] rounded-full bg-[#ff6f8e] blur-md" animate={{ opacity: blush ? 0.7 : 0 }} />
                {/* eyelids */}
                <Eyelid className="left-[50.3%] top-[26.7%] h-[10.5%] w-[12.4%]" closed={eyes === "closed" || eyes === "wink"} />
                <Eyelid className="left-[26.9%] top-[41.2%] h-[7.9%] w-[14.2%]" closed={eyes === "closed"} />
              </button>
            </motion.div>
          </motion.div>
          {burst && <Burst key={burst.key} kind={burst.kind} text={burst.text} seed={burst.key} />}
          {sleeping && <Zzz />}
        </motion.div>
      </motion.div>

      {/* footer */}
      <motion.div className="relative z-10 mt-8 flex flex-col items-center gap-3 px-6 text-center" initial={{ opacity: 0, y: 16 }} animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 16 }} transition={{ duration: 0.5 }}>
        <p className="text-sm text-paper/75">{bn ? "মাথায় বা পেটে ট্যাপ করুন, আদর করতে আঙুল বুলিয়ে দিন" : "Tap the head or the tummy, or stroke to pet"}</p>
        <button type="button" onClick={() => { onClose(); setTimeout(openShubho, 350); }} className="inline-flex h-12 items-center gap-2 rounded-full bg-[#ffd23f] px-6 text-sm font-semibold text-[#3a2400] shadow-[0_12px_30px_-12px_rgb(255_200_0/.7)] transition-transform hover:scale-[1.03]">
          <MessageCircle className="h-4 w-4" /> {bn ? "আমার সাথে চ্যাট করুন" : "Chat with me"}
        </button>
      </motion.div>
    </motion.div>
  );
}

function Eyelid({ className, closed }: { className: string; closed: boolean }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute overflow-hidden rounded-[50%] ${className}`}>
      <motion.span
        className="absolute inset-0 origin-top bg-[radial-gradient(ellipse_at_50%_20%,#ffcf2e_0%,#f6b20f_60%,#e08f00_100%)]"
        initial={false}
        animate={{ scaleY: closed ? 1 : 0 }}
        transition={{ duration: closed ? 0.07 : 0.12, ease: "easeOut" }}
      />
      <motion.span className="absolute inset-x-[12%] bottom-[46%] h-[7%] rounded-full bg-[#5a3200]/70" initial={false} animate={{ opacity: closed ? 1 : 0 }} transition={{ duration: 0.05 }} />
    </span>
  );
}

function Zzz() {
  return (
    <div aria-hidden className="pointer-events-none absolute right-[12%] top-[8%]">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="absolute font-display text-3xl font-bold text-paper/80" initial={{ opacity: 0, x: 0, y: 0, scale: 0.6 }}
          animate={{ opacity: [0, 1, 0], x: [0, 20 + i * 8], y: [0, -70 - i * 10], scale: [0.6, 1.1] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }}>
          Z
        </motion.span>
      ))}
    </div>
  );
}

/** The homepage button that brings Muhurto to life. */
export function MuhurtoButton({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Warm the images so the entrance is instant.
  useEffect(() => { [BODY, WING].forEach((s) => { const i = new Image(); i.src = s; }); }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative inline-flex h-14 items-center gap-2.5 rounded-full bg-[#ffd23f] py-2 pl-2 pr-6 text-base font-semibold text-[#3a2400] shadow-[0_14px_34px_-14px_rgb(255_200_0/.8)] transition-transform hover:scale-[1.03] ${className}`}
      >
        <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#ffd23f]/40 [animation-duration:2.4s]" />
        <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#fff3c4]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BODY} alt="" className="h-[150%] w-[150%] max-w-none translate-y-[18%] object-contain transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110" />
        </span>
        {lang === "bn" ? "মুহূর্ত" : "Muhurto"}
      </button>
      {mounted && createPortal(<AnimatePresence>{open && <Stage onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  );
}
