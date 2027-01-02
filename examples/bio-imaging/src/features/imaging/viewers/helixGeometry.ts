import { DEFAULT_DNA_BASE } from '#bio/shared/dnaEnums';

/** Projected 3D line segment forming one rung or backbone link of the B-DNA helix. */
export interface HelixSegment {
  readonly x1: number;
  readonly y1: number;
  readonly z1: number;
  readonly x2: number;
  readonly y2: number;
  readonly z2: number;
  readonly color: readonly [number, number, number];
  readonly glow: boolean;
}

/** Vertex shader projecting rotating 3D B-DNA base-pair coordinates onto clip space. */
export const VERT_HELIX = `
attribute vec3 a_pos;
attribute vec3 a_col;
uniform float u_yaw;
uniform float u_pitch;
uniform float u_aspect;
varying vec3 v_col;
void main() {
  float cy = cos(u_yaw); float sy = sin(u_yaw);
  float cp = cos(u_pitch); float sp = sin(u_pitch);
  vec3 p1 = vec3(a_pos.x * cy - a_pos.z * sy, a_pos.y, a_pos.x * sy + a_pos.z * cy);
  vec3 p2 = vec3(p1.x, p1.y * cp - p1.z * sp, p1.y * sp + p1.z * cp);
  float z = p2.z + 3.4;
  gl_Position = vec4((p2.x / z) * (1.8 / u_aspect), (p2.y / z) * 1.8, (p2.z) * 0.1, 1.0);
  gl_PointSize = 6.5;
  v_col = a_col;
}
`;

/** Fragment shader coloring B-DNA base pairs and active mutation highlights. */
export const FRAG_HELIX = `
precision mediump float;
varying vec3 v_col;
void main() {
  gl_FragColor = vec4(v_col, 1.0);
}
`;

/** Builds 3D rung and sugar-phosphate backbone segments for a DNA coding sequence. */
export const buildHelixSegments = (dna: string, highlightCodonIndex: number): HelixSegment[] => {
  const segs: HelixSegment[] = [];
  const n = Math.max(12, dna.length);
  const r = 0.56;
  let prevA: readonly [number, number, number] | null = null;
  let prevB: readonly [number, number, number] | null = null;

  for (let i = 0; i < n; i += 1) {
    const ch = dna[i] ?? DEFAULT_DNA_BASE;
    const angle = i * 0.54;
    const y = ((i / (n - 1)) - 0.5) * 2.15;

    const ax = Math.cos(angle) * r;
    const az = Math.sin(angle) * r;
    const bx = Math.cos(angle + Math.PI) * r;
    const bz = Math.sin(angle + Math.PI) * r;

    const isHighlighted = Math.floor(i / 3) === highlightCodonIndex;
    const isAT = ch === 'A' || ch === 'T';
    const rungColor: readonly [number, number, number] = isHighlighted
      ? [1.0, 0.85, 0.25]
      : isAT
        ? [0.22, 0.74, 0.97]
        : [0.06, 0.73, 0.51];

    segs.push({
      x1: ax,
      y1: y,
      z1: az,
      x2: bx,
      y2: y,
      z2: bz,
      color: rungColor,
      glow: isHighlighted,
    });

    if (prevA && prevB) {
      segs.push({
        x1: prevA[0],
        y1: prevA[1],
        z1: prevA[2],
        x2: ax,
        y2: y,
        z2: az,
        color: [0.62, 0.72, 0.86],
        glow: false,
      });
      segs.push({
        x1: prevB[0],
        y1: prevB[1],
        z1: prevB[2],
        x2: bx,
        y2: y,
        z2: bz,
        color: [0.52, 0.63, 0.78],
        glow: false,
      });
    }

    prevA = [ax, y, az];
    prevB = [bx, y, bz];
  }

  return segs;
};

/** Software 3D-projection Canvas 2D fallback when WebGL is unavailable. */
export const drawHelix2dFallback = (
  canvas: HTMLCanvasElement,
  segs: readonly HelixSegment[],
  yaw: number,
  pitch: number,
): void => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, w, h);

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const project = (x: number, y: number, z: number): readonly [number, number] => {
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp + 3.4;
    const scale = Math.min(w, h) * 0.92;
    return [w * 0.5 + (x1 / z2) * scale, h * 0.5 - (y2 / z2) * scale];
  };

  for (const s of segs) {
    const [sx1, sy1] = project(s.x1, s.y1, s.z1);
    const [sx2, sy2] = project(s.x2, s.y2, s.z2);

    ctx.strokeStyle = `rgb(${Math.round(s.color[0] * 255)}, ${Math.round(s.color[1] * 255)}, ${Math.round(s.color[2] * 255)})`;
    ctx.lineWidth = s.glow ? 3.2 : 1.9;

    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
  }
};
