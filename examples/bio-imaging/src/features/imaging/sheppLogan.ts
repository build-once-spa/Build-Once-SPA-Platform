import type { ColormapLut, SliceViewerSettings } from '#bio/shared/types';

/** Fixed 256x256 resolution of the procedural 16-bit Shepp-Logan CT/MRI phantom. */
export const PHANTOM_SIZE = 256;

interface PhantomEllipse {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angleDeg: number;
  readonly delta: number;
  readonly zScale?: number;
}

const SHEPP_LOGAN_ELLIPSES: ReadonlyArray<PhantomEllipse> = Object.freeze([
  { cx: 0, cy: 0, rx: 0.69, ry: 0.92, angleDeg: 0, delta: 1.0 },
  { cx: 0, cy: -0.0184, rx: 0.6624, ry: 0.874, angleDeg: 0, delta: -0.8 },
  { cx: 0.22, cy: 0, rx: 0.11, ry: 0.31, angleDeg: -18, delta: -0.2, zScale: 0.35 },
  { cx: -0.22, cy: 0, rx: 0.16, ry: 0.41, angleDeg: 18, delta: -0.2, zScale: 0.35 },
  { cx: 0, cy: 0.35, rx: 0.21, ry: 0.25, angleDeg: 0, delta: 0.15, zScale: 0.45 },
  { cx: 0, cy: 0.1, rx: 0.046, ry: 0.046, angleDeg: 0, delta: 0.22, zScale: 0.6 },
  { cx: 0, cy: -0.1, rx: 0.046, ry: 0.046, angleDeg: 0, delta: 0.18, zScale: 0.6 },
  { cx: -0.08, cy: -0.605, rx: 0.046, ry: 0.023, angleDeg: 0, delta: 0.25, zScale: 0.5 },
  { cx: 0, cy: -0.605, rx: 0.023, ry: 0.023, angleDeg: 0, delta: 0.25, zScale: 0.5 },
  { cx: 0.06, cy: -0.605, rx: 0.023, ry: 0.046, angleDeg: 0, delta: 0.25, zScale: 0.5 },
]);

/** Generates a deterministic 256x256 Uint16Array 16-bit Shepp-Logan phantom slice at depth `sliceZ in [0, 1]`. */
export const generateSheppLoganPhantom = (sliceZ = 0.5, size = PHANTOM_SIZE): Uint16Array => {
  const zOffset = (Math.min(1, Math.max(0, sliceZ)) - 0.5) * 2;
  const radiusMod = Math.max(0.42, Math.sqrt(Math.max(0.05, 1 - zOffset * zOffset * 0.55)));
  const out = new Uint16Array(size * size);

  const pre = SHEPP_LOGAN_ELLIPSES.map((e) => {
    const rad = (e.angleDeg * Math.PI) / 180;
    const localScale = e.zScale ? Math.max(0.25, 1 - Math.abs(zOffset) * e.zScale) : radiusMod;
    return {
      cx: e.cx * radiusMod,
      cy: e.cy * radiusMod,
      invRx2: 1 / Math.max(0.0001, (e.rx * localScale) ** 2),
      invRy2: 1 / Math.max(0.0001, (e.ry * localScale) ** 2),
      cos: Math.cos(rad),
      sin: Math.sin(rad),
      delta: e.delta,
    };
  });

  for (let y = 0; y < size; y += 1) {
    const ny = 1 - (2 * y) / (size - 1);
    for (let x = 0; x < size; x += 1) {
      const nx = (2 * x) / (size - 1) - 1;
      let val = 0;

      for (const e of pre) {
        const dx = nx - e.cx;
        const dy = ny - e.cy;
        const rx = dx * e.cos + dy * e.sin;
        const ry = -dx * e.sin + dy * e.cos;
        if (rx * rx * e.invRx2 + ry * ry * e.invRy2 <= 1) {
          val += e.delta;
        }
      }

      const clamped = Math.min(1, Math.max(0, val));
      out[y * size + x] = Math.round(clamped * 65535);
    }
  }

  return out;
};

/** Maps a normalized `[0, 1]` windowed intensity to an RGB triplet for the selected medical LUT. */
export const mapIntensityToRgb = (t: number, lut: ColormapLut): readonly [number, number, number] => {
  const x = Math.min(1, Math.max(0, t));
  if (lut === 'grayscale') {
    const g = Math.round(x * 255);
    return [g, g, g];
  }

  if (lut === 'thermal') {
    const r = Math.round(Math.min(1, x * 2.1) * 255);
    const g = Math.round(Math.min(1, Math.max(0, (x - 0.35) * 1.9)) * 255);
    const b = Math.round(Math.min(1, Math.max(0, (x - 0.72) * 3.4)) * 255);
    return [r, g, b];
  }

  if (lut === 'sobel') {
    return [Math.round(x * 75), Math.round(Math.min(1, x * 1.4) * 235), Math.round(Math.min(1, x * 1.6) * 255)];
  }

  const r = Math.round(Math.min(1, Math.max(0, 0.267 + x * (0.004 + x * 0.72))) * 255);
  const g = Math.round(Math.min(1, Math.max(0, 0.005 + x * (0.87 + x * 0.04))) * 255);
  const b = Math.round(Math.min(1, Math.max(0, 0.329 + x * (0.45 - x * 0.65))) * 255);
  return [r, g, b];
};

/** Software Canvas 2D renderer providing exact WW/WL, LUT, and 3x3 Sobel fallback when WebGL is unavailable. */
export const renderPhantomTo2dCanvas = (
  canvas: HTMLCanvasElement,
  phantom: Uint16Array,
  settings: SliceViewerSettings,
  size = PHANTOM_SIZE,
): void => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = size;
  canvas.height = size;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const low = settings.windowLevel - settings.windowWidth / 2;
  const invW = 1 / Math.max(1, settings.windowWidth);

  const sampleWindowed = (px: number, py: number): number => {
    const cx = Math.min(size - 1, Math.max(0, px));
    const cy = Math.min(size - 1, Math.max(0, py));
    const v = phantom[cy * size + cx] ?? 0;
    return Math.min(1, Math.max(0, (v - low) * invW));
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let norm = sampleWindowed(x, y);
      if (settings.lut === 'sobel') {
        const gx =
          -sampleWindowed(x - 1, y - 1) + sampleWindowed(x + 1, y - 1) -
          2 * sampleWindowed(x - 1, y) + 2 * sampleWindowed(x + 1, y) -
          sampleWindowed(x - 1, y + 1) + sampleWindowed(x + 1, y + 1);
        const gy =
          -sampleWindowed(x - 1, y - 1) - 2 * sampleWindowed(x, y - 1) - sampleWindowed(x + 1, y - 1) +
          sampleWindowed(x - 1, y + 1) + 2 * sampleWindowed(x, y + 1) + sampleWindowed(x + 1, y + 1);
        norm = Math.min(1, Math.hypot(gx, gy));
      }

      const [r, g, b] = mapIntensityToRgb(norm, settings.lut);
      const off = (y * size + x) * 4;
      data[off] = r;
      data[off + 1] = g;
      data[off + 2] = b;
      data[off + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
};
