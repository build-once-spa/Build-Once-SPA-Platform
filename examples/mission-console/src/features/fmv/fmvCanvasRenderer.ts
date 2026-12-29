import { computeTelemetryAtTime } from '#mission/shared/data/missionData';

/** Visual mode for the offline synthetic flight-test EO/IR gimbal renderer. */
export type FmvSensorMode = 'eo-daylight' | 'flir-thermal';

const drawHorizonAndPitchLadder = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pitchPx: number,
  rollRad: number,
  isIr: boolean,
): void => {
  ctx.save();
  ctx.translate(width / 2, height / 2 + pitchPx);
  ctx.rotate(-rollRad);

  const skyGrad = ctx.createLinearGradient(0, -height, 0, 0);
  skyGrad.addColorStop(0, isIr ? '#12181c' : '#0b223d');
  skyGrad.addColorStop(1, isIr ? '#28333a' : '#18446b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-width, -height, width * 2, height);

  const gndGrad = ctx.createLinearGradient(0, 0, 0, height);
  gndGrad.addColorStop(0, isIr ? '#3b474f' : '#1a2f29');
  gndGrad.addColorStop(1, isIr ? '#161d22' : '#0c1816');
  ctx.fillStyle = gndGrad;
  ctx.fillRect(-width, 0, width * 2, height);

  ctx.strokeStyle = isIr ? 'rgba(245, 185, 66, 0.72)' : 'rgba(56, 217, 245, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-width, 0);
  ctx.lineTo(width, 0);
  ctx.stroke();

  ctx.strokeStyle = isIr ? 'rgba(245, 185, 66, 0.4)' : 'rgba(56, 217, 245, 0.4)';
  for (let deg = -15; deg <= 15; deg += 5) {
    if (deg === 0) continue;

    const y = -deg * 7;
    ctx.beginPath();
    ctx.moveTo(-48, y);
    ctx.lineTo(-18, y);

    ctx.moveTo(18, y);
    ctx.lineTo(48, y);
    ctx.stroke();
  }

  ctx.restore();
};

const drawReticleAndHud = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  isIr: boolean,
): void => {
  const m = computeTelemetryAtTime(timeSec);
  const cx = width / 2;
  const cy = height / 2;
  const tx = cx + Math.sin(timeSec * 0.55) * 115;
  const ty = cy + 32 + Math.cos(timeSec * 0.4) * 38;

  const blobGrad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 22);
  blobGrad.addColorStop(0, isIr ? 'rgba(255, 250, 220, 0.96)' : 'rgba(255, 120, 80, 0.85)');
  blobGrad.addColorStop(0.5, isIr ? 'rgba(245, 158, 11, 0.55)' : 'rgba(56, 217, 245, 0.35)');
  blobGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = blobGrad;
  ctx.beginPath();
  ctx.arc(tx, ty, 22, 0, Math.PI * 2);
  ctx.fill();

  const hudColor = isIr ? '#f5b942' : '#38d9f5';
  ctx.strokeStyle = hudColor;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tx - 24, ty - 18, 48, 36);

  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 22);
  ctx.lineTo(cx, cy - 8);
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx, cy + 22);
  ctx.stroke();

  ctx.fillStyle = hudColor;
  ctx.font = '600 12px ui-monospace, SFMono-Regular, monospace';
  const modeLabel = isIr ? 'FLIR-IR WHOT · LOCK' : 'EO-HD DAY · TRACK';

  ctx.fillText(`${modeLabel} · TGT-04`, tx - 56, ty - 24);
  ctx.fillText(`ALT ${m.altitudeFt.toLocaleString()} FT`, 14, height - 36);
  ctx.fillText(`IAS ${m.airspeedKts} KTS  HDG ${(270 + Math.round(Math.sin(timeSec * 0.2) * 14)) % 360}°`, 14, height - 16);
  ctx.fillText(`T+${timeSec.toFixed(2)}s  FRAME #${String(m.frameNum).padStart(4, '0')}  24FPS`, width - 255, height - 16);
};

/** Renders a realistic 24fps aerospace EO/IR or FLIR thermal frame synchronized to `timeSec`. */
export const drawFmvSensorFrame = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  mode: FmvSensorMode,
): void => {
  const m = computeTelemetryAtTime(timeSec);
  const isIr = mode === 'flir-thermal';
  const pitchPx = Number(m.pitchDeg) * 7;
  const rollRad = (Number(m.rollDeg) * Math.PI) / 180;

  ctx.save();
  ctx.fillStyle = isIr ? '#0a0d0f' : '#081320';
  ctx.fillRect(0, 0, width, height);

  drawHorizonAndPitchLadder(ctx, width, height, pitchPx, rollRad, isIr);
  drawReticleAndHud(ctx, width, height, timeSec, isIr);
  ctx.restore();
};
