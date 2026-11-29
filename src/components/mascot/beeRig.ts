/*
 * Muhu Bee rig — Live2D-style mesh deformation of the character art.
 *
 * The body art (640×855) is drawn as a fine WebGL triangle mesh. Every frame each vertex is moved by a
 * set of smooth deformers (eyes close/widen/look, brows, mouth open/smile/frown, cheeks, springy
 * antennae, a head bone on the neck, belly, breathing, squash & stretch around the feet). All controls
 * are driven by damped springs, so motion has anticipation, overshoot and follow-through instead of
 * linear tweens. A 2D overlay adds lash lines and blush that follow the deformed face.
 */

export const ART_W = 640;
export const ART_H = 855;
const PAD = 140; // room around the art for squash, antennae and head turns

export type Param =
  | "headRot" | "headX" | "headY" | "lookX" | "lookY" | "blinkL" | "blinkR" | "squint" | "wide" | "brow"
  | "mouthOpen" | "smile" | "cheek" | "squash" | "belly" | "ant" | "wing" | "lean" | "turnX" | "turnY"
  // gaze tracking: the neck's own turn and each eye's own aim (added on top of the reaction controls)
  | "neckRot" | "neckX" | "neckY" | "eyeLX" | "eyeLY" | "eyeRX" | "eyeRY";

/** [stiffness, damping] per control: low damping = bouncy, high = settles quickly. */
const SPRING: Record<Param, [number, number]> = {
  headRot: [110, 16], headX: [120, 17], headY: [120, 17], lookX: [420, 36], lookY: [420, 36],
  blinkL: [300, 34], blinkR: [300, 34], squint: [320, 28], wide: [420, 22], brow: [260, 20],
  mouthOpen: [520, 28], smile: [240, 22], cheek: [150, 18], squash: [420, 14], belly: [320, 20],
  ant: [70, 3.2], wing: [60, 12], lean: [120, 12], turnX: [210, 29], turnY: [210, 29],
  // critically damped: they arrive exactly where they aim, with no overshoot or wobble
  neckRot: [190, 27.5], neckX: [190, 27.5], neckY: [190, 27.5],
  eyeLX: [600, 49], eyeLY: [600, 49], eyeRX: [600, 49], eyeRY: [600, 49],
};

// Face landmarks in art pixels (measured on the character art).
export const EYES = [
  { cx: 363, cy: 278, rx: 41, ry: 46, tilt: -18, key: "blinkR" as const }, // upper eye (viewer's right)
  { cx: 219, cy: 390, rx: 45, ry: 39, tilt: -24, key: "blinkL" as const }, // lower eye (viewer's left)
];
const BROWS = [{ cx: 280, cy: 190, r: 50 }, { cx: 150, cy: 300, r: 45 }];
const MOUTH = { cx: 330, cy: 410, rx: 40, ry: 20 };
const CHEEKS = [{ cx: 413, cy: 383, r: 55 }, { cx: 190, cy: 430, r: 48 }];
const NECK = { x: 320, y: 500 };
/** The head as a sphere: turning it slides the face across the sphere (centre moves most, rim stays). */
const HEAD = { cx: 330, cy: 300, rx: 240, ry: 235 };
const FEET = { x: 440, y: 840 };
const BELLY = { cx: 275, cy: 675, r: 165 };
const ANTENNAE = [
  { pts: [[177, 136], [160, 50], [253, 17]] as [number, number][], phase: 0 },
  { pts: [[142, 172], [67, 133], [18, 193]] as [number, number][], phase: 1.7 },
];
const WING_PIVOT = { x: 198, y: 515 };
const WING_BOX = { x0: 8, y0: 350, x1: 210, y1: 590 };

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const VS = `attribute vec2 p; attribute vec2 uv; varying vec2 v; void main(){ v = uv; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, v); }`;

type Mesh = { cols: number; rows: number; base: Float32Array; uv: Float32Array; pos: Float32Array; idx: Uint16Array; posBuf: WebGLBuffer; uvBuf: WebGLBuffer; idxBuf: WebGLBuffer; tex: WebGLTexture };

export class BeeRig {
  readonly p = {} as Record<Param, number>;
  readonly target = {} as Record<Param, number>;
  private vel = {} as Record<Param, number>;
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private body!: Mesh;
  private wingMesh!: Mesh;
  private raf = 0;
  private last = 0;
  private time = 0;
  private wingPhase = 0;
  private antVel = 0;
  private antAngle = [0, 0];
  private antV = [0, 0];
  private lastHeadRot = 0;
  private fur = ["rgb(255,196,30)", "rgb(255,196,30)"];
  /** Wing speed 0 (resting) … 1 (buzzing). */
  wingSpeed = 0.15;
  /** Breathing depth multiplier (sleep breathes deeper and slower). */
  breath = 1;
  breathRate = 1.6;

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLCanvasElement, bodyImg: HTMLImageElement, wingImg: HTMLImageElement) {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) throw new Error("webgl");
    this.gl = gl;
    (Object.keys(SPRING) as Param[]).forEach((k) => { this.p[k] = 0; this.target[k] = 0; this.vel[k] = 0; });
    this.prog = this.program();
    this.body = this.mesh(bodyImg, { x0: 0, y0: 0, x1: ART_W, y1: ART_H }, 80, 107);
    this.wingMesh = this.mesh(wingImg, WING_BOX, 14, 16);
    this.fur = EYES.map((e) => sampleFur(bodyImg, e.cx, e.cy - e.ry * 1.25, e.cx, e.cy + e.ry * 1.3));
  }

  /** Canvas size in CSS px for a given art width (keeps the padding proportional). */
  static outerSize(artWidth: number) {
    const s = artWidth / ART_W;
    return { w: (ART_W + PAD * 2) * s, h: (ART_H + PAD * 2) * s, pad: PAD * s };
  }

  set(t: Partial<Record<Param, number>>) { Object.assign(this.target, t); }
  kick(p: Param, v: number) { this.vel[p] += v; }
  /** Flicks the antennae (they keep wobbling on their own spring). */
  flick(v: number) { this.antV[0] += v; this.antV[1] += v * 0.8; }

  start() { this.last = performance.now(); const loop = (t: number) => { this.frame(t); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); }
  stop() {
    cancelAnimationFrame(this.raf);
    const gl = this.gl;
    for (const m of [this.body, this.wingMesh]) { gl.deleteBuffer(m.posBuf); gl.deleteBuffer(m.uvBuf); gl.deleteBuffer(m.idxBuf); gl.deleteTexture(m.tex); }
    gl.deleteProgram(this.prog);
  }

  /** Maps a point on the canvas (CSS px, top-left origin) to art pixels, ignoring deformation. */
  toArt(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    const s = r.width / (ART_W + PAD * 2);
    return { x: x / s - PAD, y: y / s - PAD };
  }

  /* ── deformation ─────────────────────────────────────────────────────── */
  private deform(x: number, y: number, out: [number, number], wing = false, overlay = false) {
    const P = this.p;
    let X = x, Y = y;
    if (!wing) {
      // Eyes: close (blink / happy squint), widen, look around.
      for (const e of EYES) {
        if (overlay) break; // lids are drawn on top of the eye; they follow the head, not the eye warp
        const dx = (x - e.cx) / e.rx, dy = (y - e.cy) / e.ry;
        const d = Math.sqrt(dx * dx + dy * dy);
        const w = 1 - smooth(1.12, 1.75, d);
        if (w <= 0) continue;
        const close = Math.min(1, Math.max(P[e.key], P.squint * 0.92));
        // blink closes toward a line just above centre; a happy squint lifts the lower lid
        const lid = e.cy - e.ry * (0.1 + 0.25 * Math.min(1, P.squint));
        Y = Y + (lid + (y - lid) * (1 - close) - y) * w;
        const wide = 1 + 0.2 * P.wide;
        X = X + (e.cx + (x - e.cx) * wide - x) * w;
        Y = Y + (e.cy + (y - e.cy) * wide - y) * w * (1 - close);
        const inner = 1 - smooth(0.25, 0.8, d);
        const ax = P.lookX + (e.key === "blinkR" ? P.eyeRX : P.eyeLX);
        const ay = P.lookY + (e.key === "blinkR" ? P.eyeRY : P.eyeLY);
        X += ax * e.rx * 0.34 * inner;
        Y += ay * e.ry * 0.3 * inner * (1 - close);
      }
      for (const b of BROWS) {
        const d = Math.hypot(x - b.cx, y - b.cy) / b.r;
        const w = 1 - smooth(0.4, 1.2, d);
        if (w > 0) Y -= P.brow * 10 * w;
      }
      {
        const m = MOUTH;
        const dx = (x - m.cx) / (m.rx * 1.9), dy = (y - m.cy) / (m.ry * 2.6);
        const w = (1 - smooth(0.1, 1.3, Math.sqrt(dx * dx + dy * dy))) * smooth(374, 394, y + 6 * (1 - Math.abs(dx)));
        if (w > 0) {
          Y += ((m.cy - 4 + (y - m.cy + 4) * (1 + 0.95 * P.mouthOpen)) - y) * w;
          X += ((m.cx + (x - m.cx) * (1 + 0.16 * Math.max(0, P.smile) + 0.1 * P.mouthOpen)) - x) * w;
          const side = (x - m.cx) / m.rx;
          Y -= P.smile * 7 * side * side * w; // corners up (smile) / down (frown)
        }
      }
      for (const c of CHEEKS) {
        const d = Math.hypot(x - c.cx, y - c.cy) / c.r;
        const w = 1 - smooth(0.3, 1.3, d);
        if (w > 0) { const s = 1 + 0.1 * P.cheek * w; X = c.cx + (X - c.cx) * s; Y = c.cy + (Y - c.cy) * s; }
      }
      // Antennae bend: rotation grows along the antenna (base stiff, tip springy).
      ANTENNAE.forEach((a, i) => {
        const { d, t } = polyDist(x, y, a.pts);
        const w = 1 - smooth(12, 30, d);
        if (w <= 0 || t <= 0) return;
        const ang = this.antAngle[i] * t * w;
        const [bx, by] = a.pts[0];
        const c = Math.cos(ang), s = Math.sin(ang);
        const rx = X - bx, ry = Y - by;
        X = bx + rx * c - ry * s; Y = by + rx * s + ry * c;
      });
    }
    // Head turn (yaw / pitch): the face glides over the round head toward where it looks.
    if (P.turnX !== 0 || P.turnY !== 0) {
      // The whole face (both eyes, nose, mouth) moves together as one rigid piece, and only the fur near the
      // head's outline compresses/stretches — so it reads as a turn, never as the face warping or the head
      // spinning. The squeeze is gentle enough that the mesh can never fold over itself.
      const d = Math.hypot((x - HEAD.cx) / HEAD.rx, (y - HEAD.cy) / HEAD.ry);
      if (d < 1) {
        const dome = (1 - smooth(0.6, 1, d)) * (1 - smooth(450, 570, y)) * (wing ? smooth(110, 205, x) : 1);
        const tx = Math.max(-1.1, Math.min(1.1, P.turnX)), ty = Math.max(-1.1, Math.min(1.1, P.turnY));
        X += tx * 44 * dome;
        Y += ty * 26 * dome;
      }
    }
    // Head bone: everything above the neck turns and moves with the head.
    // (the wing's inner edge rides along with the head so no gap opens between them)
    const wh = (1 - smooth(440, 575, y)) * (wing ? 0.65 + 0.35 * smooth(110, 205, x) : 1);
    if (wh > 0) {
      const a = ((P.headRot + P.neckRot) * Math.PI / 180) * wh;
      const c = Math.cos(a), s = Math.sin(a);
      const rx = X - NECK.x, ry = Y - NECK.y;
      X = NECK.x + rx * c - ry * s + (P.headX + P.neckX) * wh;
      Y = NECK.y + rx * s + ry * c + (P.headY + P.neckY) * wh;
    }
    // Belly: breathing and tickle-crunch.
    {
      const d = Math.hypot(x - BELLY.cx, y - BELLY.cy) / BELLY.r;
      const w = 1 - smooth(0.2, 1.1, d);
      if (w > 0) {
        const s = 1 + (Math.sin(this.time * this.breathRate) * 0.012 * this.breath - 0.07 * P.belly) * w;
        X = BELLY.cx + (X - BELLY.cx) * s; Y = BELLY.cy + (Y - BELLY.cy) * s;
      }
    }
    // Whole body: squash & stretch around the feet (volume preserving), lean.
    {
      const q = P.squash * 0.16;
      const sx = 1 + q, sy = 1 / (1 + q);
      X = FEET.x + (X - FEET.x) * sx;
      Y = FEET.y + (Y - FEET.y) * sy;
      const a = P.lean * Math.PI / 180;
      const c = Math.cos(a), s = Math.sin(a);
      const rx = X - FEET.x, ry = Y - FEET.y;
      X = FEET.x + rx * c - ry * s; Y = FEET.y + rx * s + ry * c;
    }
    out[0] = X; out[1] = Y;
  }

  private wingDeform(x: number, y: number, out: [number, number]) {
    // Flap: rotate about the shoulder and foreshorten (the wing beats toward the viewer).
    const beat = Math.sin(this.wingPhase);
    const a = (-16 * this.p.wing - 12 * this.wingSpeed * (beat * 0.5 + 0.5)) * Math.PI / 180;
    const fx = 1 - 0.22 * this.wingSpeed * (beat * 0.5 + 0.5);
    let X = WING_PIVOT.x + (x - WING_PIVOT.x) * fx, Y = y;
    const c = Math.cos(a), s = Math.sin(a);
    const rx = X - WING_PIVOT.x, ry = Y - WING_PIVOT.y;
    X = WING_PIVOT.x + rx * c - ry * s; Y = WING_PIVOT.y + rx * s + ry * c;
    this.deform(X, Y, out, true);
  }

  /* ── frame ───────────────────────────────────────────────────────────── */
  private frame(now: number) {
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    for (const k of Object.keys(SPRING) as Param[]) {
      const [kk, c] = SPRING[k];
      this.vel[k] += (kk * (this.target[k] - this.p[k]) - c * this.vel[k]) * dt;
      this.p[k] += this.vel[k] * dt;
    }
    // Antennae: their own wobbly springs, pushed by head motion and a gentle idle sway.
    const headVel = (this.p.headRot - this.lastHeadRot) / Math.max(dt, 0.001);
    this.lastHeadRot = this.p.headRot;
    for (let i = 0; i < 2; i++) {
      const sway = Math.sin(this.time * 1.3 + ANTENNAE[i].phase) * 0.05 + this.p.ant * 0.25;
      this.antV[i] += (60 * (sway - this.antAngle[i]) - 2.6 * this.antV[i] - headVel * 0.012 - this.vel.squash * 0.05 - this.vel.headY * 0.004) * dt;
      this.antAngle[i] += this.antV[i] * dt;
    }
    this.wingPhase += dt * (6 + 70 * this.wingSpeed);
    this.draw();
  }

  private draw() {
    const gl = this.gl, c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.overlay.width = w; this.overlay.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    this.update(this.wingMesh, true);
    this.render(this.wingMesh);
    this.update(this.body, false);
    this.render(this.body);
    this.drawOverlay(w, h);
  }

  private update(m: Mesh, wing: boolean) {
    const o: [number, number] = [0, 0];
    const W = ART_W + PAD * 2, H = ART_H + PAD * 2;
    for (let i = 0; i < m.base.length; i += 2) {
      if (wing) this.wingDeform(m.base[i], m.base[i + 1], o); else this.deform(m.base[i], m.base[i + 1], o);
      m.pos[i] = ((o[0] + PAD) / W) * 2 - 1;
      m.pos[i + 1] = 1 - ((o[1] + PAD) / H) * 2;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.pos);
  }

  private render(m: Mesh) {
    const gl = this.gl;
    const pl = gl.getAttribLocation(this.prog, "p"), ul = gl.getAttribLocation(this.prog, "uv");
    gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
    gl.enableVertexAttribArray(pl);
    gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
    gl.enableVertexAttribArray(ul);
    gl.vertexAttribPointer(ul, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
    gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0);
  }

  /** Lash lines on closed eyes and a blush that follow the deformed face. */
  private drawOverlay(w: number, h: number) {
    const ctx = this.overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const s = w / (ART_W + PAD * 2);
    const map = (x: number, y: number) => { const o: [number, number] = [0, 0]; this.deform(x, y, o, false, true); return [(o[0] + PAD) * s, (o[1] + PAD) * s] as const; };
    const P = this.p;
    if (P.cheek > 0.02) {
      for (const c of CHEEKS) {
        const [x, y] = map(c.cx, c.cy + 6);
        const g = ctx.createRadialGradient(x, y, 0, x, y, c.r * 0.75 * s);
        g.addColorStop(0, `rgba(255,95,130,${0.42 * Math.min(1, P.cheek)})`);
        g.addColorStop(1, "rgba(255,95,130,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, c.r * 0.75 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
    EYES.forEach((e, i) => {
      const close = Math.min(1, Math.max(P[e.key], P.squint * 0.92));
      if (close < 0.3) return;
      const th = (e.tilt * Math.PI) / 180, ct = Math.cos(th), st = Math.sin(th);
      const lidY = -e.ry * (0.1 + 0.25 * Math.min(1, P.squint)); // in the eye's own frame
      // eye frame (u along the eye, v down) → art → deformed canvas
      const at = (u: number, v: number) => map(e.cx + u * ct - v * st, e.cy + lidY + u * st + v * ct);
      // eyelid: fur-coloured cover over whatever is left of the eye
      ctx.fillStyle = this.fur[i];
      ctx.shadowColor = this.fur[i];
      ctx.shadowBlur = 10 * s; // soft edge so the lid melts into the fur
      ctx.globalAlpha = Math.min(1, (close - 0.3) / 0.45);
      ctx.beginPath();
      for (let k = 0; k <= 28; k++) {
        const t = (k / 28) * Math.PI * 2;
        const [x, y] = at(Math.cos(t) * e.rx * 1.12, Math.sin(t) * (e.ry * 0.55 * (1 - close) + 9));
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      if (close < 0.55) return;
      // lash line: a smiling "^" arc for happy eyes, a relaxed "‿" for blinks and sleep, with little lashes
      const alpha = (close - 0.55) / 0.45;
      const happy = P.squint > P[e.key];
      const amp = e.ry * (happy ? 0.38 : 0.26) * (happy ? -1 : 1);
      ctx.strokeStyle = `rgba(66,33,6,${0.92 * alpha})`;
      ctx.lineWidth = Math.max(2.4, 7 * s);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const t = (k / 16) * 2 - 1;
        const [x, y] = at(t * e.rx * 0.9, (1 - t * t) * amp);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (!happy) {
        ctx.lineWidth = Math.max(1.6, 4 * s);
        for (const t of [0.55, 0.85]) {
          const [x1, y1] = at(t * e.rx * 0.9, (1 - t * t) * amp);
          const [x2, y2] = at(t * e.rx * 1.05, (1 - t * t) * amp + e.ry * 0.22);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
      }
    });
  }

  /* ── GL setup ────────────────────────────────────────────────────────── */
  private program() {
    const gl = this.gl;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return p;
  }

  private mesh(img: HTMLImageElement, box: { x0: number; y0: number; x1: number; y1: number }, cols: number, rows: number): Mesh {
    const gl = this.gl;
    const n = (cols + 1) * (rows + 1);
    const base = new Float32Array(n * 2), uv = new Float32Array(n * 2), pos = new Float32Array(n * 2);
    let k = 0;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const x = box.x0 + (box.x1 - box.x0) * (c / cols), y = box.y0 + (box.y1 - box.y0) * (r / rows);
      base[k] = x; base[k + 1] = y; uv[k] = x / ART_W; uv[k + 1] = y / ART_H; k += 2;
    }
    const idx = new Uint16Array(cols * rows * 6);
    k = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.set([a, d, b, b, d, e], k); k += 6;
    }
    const posBuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    const uvBuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const idxBuf = gl.createBuffer()!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { cols, rows, base, uv, pos, idx, posBuf, uvBuf, idxBuf, tex };
  }
}

/** Average fur colour around a point pair (used to paint eyelids that match the art). */
function sampleFur(img: HTMLImageElement, x1: number, y1: number, x2: number, y2: number) {
  try {
    const c = document.createElement("canvas");
    c.width = ART_W; c.height = ART_H;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    let r = 0, gg = 0, b = 0, n = 0;
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      const d = g.getImageData(Math.round(x) - 6, Math.round(y) - 6, 12, 12).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    }
    return n ? `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})` : "rgb(255,196,30)";
  } catch {
    return "rgb(255,196,30)";
  }
}

/** Distance from a point to a polyline, and how far along it (0 at the base … 1 at the tip). */
function polyDist(x: number, y: number, pts: [number, number][]) {
  let best = Infinity, bestT = 0, acc = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) lens.push(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const vx = bx - ax, vy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(x - (ax + vx * u), y - (ay + vy * u));
    if (d < best) { best = d; bestT = (acc + lens[i] * u) / total; }
    acc += lens[i];
  }
  return { d: best, t: bestT };
}
