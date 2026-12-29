import type { IntradayPnlBucket } from '#pnl/shared/types';

const formatCompactUsd = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val >= 0 ? '+' : '-';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  return `${sign}$${abs.toFixed(0)}`;
};

/** Prepares a crisp hi-DPI 2D canvas surface respecting devicePixelRatio. */
export const prepareHiDpiCanvas = (
  canvas: HTMLCanvasElement,
  logicalH: number,
): { ctx: CanvasRenderingContext2D; w: number; h: number } | null => {
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, Math.round(rect.width || 520));
  const h = logicalH;

  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
};

/** Draws the synchronized intraday multi-region cumulative PnL curve onto a crisp hi-DPI canvas. */
export const drawIntradayPnlChart = (canvas: HTMLCanvasElement | null, series: ReadonlyArray<IntradayPnlBucket>): void => {
  if (!canvas || series.length < 2) return;
  const setup = prepareHiDpiCanvas(canvas, 240);
  if (!setup) return;

  const { ctx, w, h } = setup;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 30;

  const plotW = Math.max(40, w - padL - padR);
  const plotH = Math.max(40, h - padT - padB);

  let minV = 0;
  let maxV = 0;
  for (const pt of series) {
    minV = Math.min(minV, pt.americasCumUsd, pt.emeaCumUsd, pt.apacCumUsd, pt.totalCumUsd);
    maxV = Math.max(maxV, pt.americasCumUsd, pt.emeaCumUsd, pt.apacCumUsd, pt.totalCumUsd);
  }
  const span = Math.max(10_000, maxV - minV);
  minV -= span * 0.08;
  maxV += span * 0.08;

  const toX = (i: number): number => padL + (i / (series.length - 1)) * plotW;
  const toY = (v: number): number => padT + (1 - (v - minV) / (maxV - minV)) * plotH;

  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#94a3b8';

  for (let g = 0; g <= 4; g += 1) {
    const val = minV + (g / 4) * (maxV - minV);
    const y = toY(val);

    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(formatCompactUsd(val), 6, y + 3);
  }

  const zeroY = toY(0);
  if (zeroY >= padT && zeroY <= h - padB) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(w - padR, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const lines: ReadonlyArray<{ color: string; width: number; pick: (p: IntradayPnlBucket) => number }> = [
    { color: '#10b981', width: 2, pick: (p) => p.americasCumUsd },
    { color: '#38bdf8', width: 2, pick: (p) => p.emeaCumUsd },
    { color: '#f59e0b', width: 2, pick: (p) => p.apacCumUsd },
    { color: '#f8fafc', width: 2.4, pick: (p) => p.totalCumUsd },
  ];

  for (const line of lines) {
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width;
    ctx.beginPath();
    series.forEach((pt, idx) => {
      const x = toX(idx);
      const y = toY(line.pick(pt));
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  ctx.fillStyle = '#94a3b8';
  for (const idx of [0, Math.floor(series.length / 2), series.length - 1]) {
    const label = series[idx]?.timeLabel ?? '';
    ctx.fillText(label, Math.min(w - 38, Math.max(padL, toX(idx) - 16)), h - 10);
  }
};
