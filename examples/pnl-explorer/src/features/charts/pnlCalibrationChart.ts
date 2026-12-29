import { prepareHiDpiCanvas } from './pnlCharts.ts';
import type { CalibrationBin } from '#pnl/shared/types';

/** Draws the 10-decile probabilistic forecast calibration reliability diagram vs. y = x diagonal. */
export const drawCalibrationChart = (canvas: HTMLCanvasElement | null, bins: ReadonlyArray<CalibrationBin>): void => {
  if (!canvas || bins.length === 0) return;
  const setup = prepareHiDpiCanvas(canvas, 240);
  if (!setup) return;

  const { ctx, w, h } = setup;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 30;

  const plotW = Math.max(40, w - padL - padR);
  const plotH = Math.max(40, h - padT - padB);

  const toX = (p: number): number => padL + p * plotW;
  const toY = (r: number): number => padT + (1 - r) * plotH;

  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#94a3b8';

  for (let g = 0; g <= 4; g += 1) {
    const p = g * 0.25;
    const y = toY(p);
    const x = toX(p);

    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.moveTo(x, padT);
    ctx.lineTo(x, h - padB);
    ctx.stroke();

    ctx.fillText(`${Math.round(p * 100)}%`, 8, y + 3);
    ctx.fillText(`${Math.round(p * 100)}%`, Math.min(w - 30, x - 10), h - 10);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.moveTo(toX(0), toY(0));
  ctx.lineTo(toX(1), toY(1));
  ctx.stroke();
  ctx.setLineDash([]);

  const populated = bins.filter((b) => b.count > 0);
  if (populated.length === 0) return;

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  populated.forEach((b, i) => {
    const x = toX(b.meanPredicted);
    const y = toY(b.realizedRate);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  for (const b of populated) {
    const x = toX(b.meanPredicted);
    const y = toY(b.realizedRate);

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#090a0f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
};
