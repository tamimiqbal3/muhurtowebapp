"use client";

/**
 * Makes a logo's plain white / light-grey backdrop transparent, in the browser, without touching the artwork:
 * only light, colourless pixels connected to the image's outer edge are cleared (a flood fill from the border),
 * so a white letter inside the logo, or a logo that is itself a coloured block (e.g. American Express), is kept.
 * Results are cached per image. Images that can't be read (another site's file) are shown unchanged.
 */
const cache = new Map<string, Promise<string>>();

export function clearLogoBg(src: string): Promise<string> {
  let p = cache.get(src);
  if (!p) { p = run(src).catch(() => src); cache.set(src, p); }
  return p;
}

const isLight = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return min >= 205 && max - min <= 28; // near-white / light grey, no real colour
};

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    if (/^https?:/.test(src) && !src.startsWith(location.origin)) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

async function run(src: string): Promise<string> {
  const img = await load(src);
  const w = img.naturalWidth || 0, h = img.naturalHeight || 0;
  if (!w || !h) return src; // an SVG with no size of its own: these are transparent already
  const big = Math.max(w, h), scale = Math.min(900, Math.max(300, big)) / big; // work at 300–900 px for clean edges
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H); // throws for unreadable cross-site images → original kept
  const px = data.data;

  // Only act when the border is mostly an opaque light backdrop.
  let border = 0, light = 0;
  const at = (x: number, y: number) => (y * W + x) * 4;
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { border++; const i = at(x, y); if (px[i + 3] > 200 && isLight(px[i], px[i + 1], px[i + 2])) light++; }
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { border++; const i = at(x, y); if (px[i + 3] > 200 && isLight(px[i], px[i + 1], px[i + 2])) light++; }
  if (light / border < 0.6) return src; // already transparent, or the logo is a coloured block — leave it

  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  const push = (x: number, y: number) => { const k = y * W + x; if (!seen[k]) { seen[k] = 1; stack.push(k); } };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
  for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  while (stack.length) {
    const k = stack.pop()!, i = k * 4;
    if (px[i + 3] === 0 || !isLight(px[i], px[i + 1], px[i + 2])) continue;
    px[i + 3] = 0;
    const x = k % W, y = (k - x) / W;
    if (x > 0) push(x - 1, y); if (x < W - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < H - 1) push(x, y + 1);
  }
  // Soften the anti-aliased rim next to the cleared area so no pale halo is left.
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = at(x, y);
    if (px[i + 3] === 0) continue;
    const near = px[at(x - 1, y) + 3] === 0 || px[at(x + 1, y) + 3] === 0 || px[at(x, y - 1) + 3] === 0 || px[at(x, y + 1) + 3] === 0;
    if (!near) continue;
    const m = Math.min(px[i], px[i + 1], px[i + 2]);
    if (m > 150) px[i + 3] = Math.round(px[i + 3] * Math.max(0, (255 - m) / 105));
  }
  ctx.putImageData(data, 0, 0);
  return c.toDataURL("image/png");
}
