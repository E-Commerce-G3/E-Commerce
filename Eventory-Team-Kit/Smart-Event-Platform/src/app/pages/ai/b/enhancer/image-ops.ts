// Brief 10 · in-browser photo edits for product images (no external service, no upload). Agent B.
// Auto-levels, brightness, sharpening, background whitening by flood-fill from the edges, auto-crop.

export interface EnhanceOptions {
  autoLevels: boolean;
  /** -50 … 50 */
  brightness: number;
  /** 0 … 100 */
  sharpen: number;
  whiteBackground: boolean;
  /** Colour distance 5 … 80 for the background flood-fill. */
  tolerance: number;
  crop: boolean;
  /** Make the output square (marketplace grids). */
  square: boolean;
}

export const DEFAULT_OPTIONS: EnhanceOptions = {
  autoLevels: true,
  brightness: 0,
  sharpen: 30,
  whiteBackground: false,
  tolerance: 28,
  crop: false,
  square: false,
};

export async function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  return img;
}

/** Applies the options and returns a JPEG data URL (PNG keeps quality for small images). */
export function enhance(img: HTMLImageElement, o: EnhanceOptions): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;

  let mask: Uint8Array | null = null;
  if (o.whiteBackground || o.crop) mask = backgroundMask(d, w, h, o.tolerance);
  if (o.autoLevels) autoLevels(d);
  if (o.brightness) brightness(d, o.brightness);
  if (o.sharpen > 0) sharpen(d, w, h, o.sharpen / 100);
  if (o.whiteBackground && mask) whiten(d, w, h, mask);
  ctx.putImageData(image, 0, 0);

  let box = { x: 0, y: 0, w, h };
  if (o.crop && mask) box = contentBox(mask, w, h) ?? box;
  let outW = box.w;
  let outH = box.h;
  if (o.square) outW = outH = Math.max(box.w, box.h);
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d')!;
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, outW, outH);
  octx.drawImage(canvas, box.x, box.y, box.w, box.h, Math.round((outW - box.w) / 2), Math.round((outH - box.h) / 2), box.w, box.h);
  return out.toDataURL('image/jpeg', 0.92);
}

/**
 * Stretches each channel between its 0.5% and 99.5% percentiles over the whole photo. The stretch
 * is capped (black point ≤ 40, white point ≥ 215) so a plain or single-colour item never turns
 * into a flat black or white block.
 */
function autoLevels(d: Uint8ClampedArray): void {
  const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    hist[0][d[i]]++;
    hist[1][d[i + 1]]++;
    hist[2][d[i + 2]]++;
  }
  const lut = hist.map((h) => {
    let lo = 0;
    let hi = 255;
    for (let acc = 0; lo < 255 && (acc += h[lo]) < n * 0.005; lo++);
    for (let acc = 0; hi > 0 && (acc += h[hi]) < n * 0.005; hi--);
    lo = Math.min(lo, 40);
    hi = Math.max(hi, 215);
    return Uint8ClampedArray.from({ length: 256 }, (_, v) => ((v - lo) * 255) / (hi - lo));
  });
  for (let i = 0; i < d.length; i += 4) {
    d[i] = lut[0][d[i]];
    d[i + 1] = lut[1][d[i + 1]];
    d[i + 2] = lut[2][d[i + 2]];
  }
}

function brightness(d: Uint8ClampedArray, amount: number): void {
  const k = amount * 2;
  for (let i = 0; i < d.length; i += 4) {
    d[i] += k;
    d[i + 1] += k;
    d[i + 2] += k;
  }
}

/** Unsharp-style 3×3 sharpen blended by strength 0…1. */
function sharpen(d: Uint8ClampedArray, w: number, h: number, strength: number): void {
  const src = new Uint8ClampedArray(d);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const lap = 4 * src[i + c] - src[i - 4 + c] - src[i + 4 + c] - src[i - w * 4 + c] - src[i + w * 4 + c];
        d[i + c] = src[i + c] + lap * strength;
      }
    }
  }
}

/**
 * Marks background pixels (1) by flood-filling from the image border through pixels close to the
 * average border colour. Works for plain or studio-like backgrounds, not for busy scenes.
 */
function backgroundMask(d: Uint8ClampedArray, w: number, h: number, tolerance: number): Uint8Array {
  let r = 0, g = 0, b = 0, n = 0;
  const sample = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  };
  for (let x = 0; x < w; x += 4) { sample(x, 0); sample(x, h - 1); }
  for (let y = 0; y < h; y += 4) { sample(0, y); sample(w - 1, y); }
  r /= n; g /= n; b /= n;
  const tol2 = tolerance * tolerance * 3;
  const mask = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (p: number) => {
    if (mask[p]) return;
    const i = p * 4;
    const dr = d[i] - r, dg = d[i + 1] - g, db = d[i + 2] - b;
    if (dr * dr + dg * dg + db * db <= tol2) {
      mask[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  return mask;
}

/** Background to white, with a 1-pixel soft edge so the cut-out doesn't look jagged. */
function whiten(d: Uint8ClampedArray, w: number, h: number, mask: Uint8Array): void {
  for (let p = 0; p < mask.length; p++) {
    const i = p * 4;
    if (mask[p]) {
      d[i] = d[i + 1] = d[i + 2] = 255;
      continue;
    }
    const x = p % w;
    const y = (p / w) | 0;
    let bg = 0;
    if (x > 0 && mask[p - 1]) bg++;
    if (x < w - 1 && mask[p + 1]) bg++;
    if (y > 0 && mask[p - w]) bg++;
    if (y < h - 1 && mask[p + w]) bg++;
    if (bg) {
      const a = bg / 8;
      d[i] += (255 - d[i]) * a;
      d[i + 1] += (255 - d[i + 1]) * a;
      d[i + 2] += (255 - d[i + 2]) * a;
    }
  }
}

/** Bounding box of the foreground plus a 6% margin; null if nothing was found. */
function contentBox(mask: Uint8Array, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0 || (x1 - x0) * (y1 - y0) < w * h * 0.02) return null;
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06);
  const x = Math.max(0, x0 - m);
  const y = Math.max(0, y0 - m);
  return { x, y, w: Math.min(w, x1 + m + 1) - x, h: Math.min(h, y1 + m + 1) - y };
}
