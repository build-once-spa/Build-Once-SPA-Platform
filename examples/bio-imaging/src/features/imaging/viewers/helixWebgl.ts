import type { HelixSegment } from './helixGeometry.ts';
import { FRAG_HELIX, VERT_HELIX } from './helixGeometry.ts';

/** Creates and links the WebGL shader program + vertex buffer for the 3D B-DNA helix. */
export const createHelixProgram = (gl: WebGLRenderingContext): { program: WebGLProgram; vbo: WebGLBuffer } | null => {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  gl.shaderSource(vs, VERT_HELIX);
  gl.compileShader(vs);
  gl.shaderSource(fs, FRAG_HELIX);
  gl.compileShader(fs);

  const program = gl.createProgram();
  if (!program) return null;

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  const vbo = gl.createBuffer();
  if (!vbo) {
    gl.deleteProgram(program);
    return null;
  }

  return { program, vbo };
};

/** Uploads helix segment vertices and renders the 3D double helix via WebGL. */
export const drawHelixWebgl = (
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  vbo: WebGLBuffer,
  canvas: HTMLCanvasElement,
  segs: readonly HelixSegment[],
  yaw: number,
  pitch: number,
): void => {
  const verts = new Float32Array(segs.length * 12);
  for (const [i, s] of segs.entries()) {
    const o = i * 12;
    verts.set([
      s.x1,
      s.y1,
      s.z1,
      s.color[0],
      s.color[1],
      s.color[2],
    ], o);
    verts.set([
      s.x2,
      s.y2,
      s.z2,
      s.color[0],
      s.color[1],
      s.color[2],
    ], o + 6);
  }

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.027, 0.035, 0.059, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  const colLoc = gl.getAttribLocation(program, 'a_col');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(colLoc);
  gl.vertexAttribPointer(colLoc, 3, gl.FLOAT, false, 24, 12);

  gl.uniform1f(gl.getUniformLocation(program, 'u_yaw'), yaw);
  gl.uniform1f(gl.getUniformLocation(program, 'u_pitch'), pitch);
  gl.uniform1f(gl.getUniformLocation(program, 'u_aspect'), canvas.width / canvas.height);
  gl.drawArrays(gl.LINES, 0, segs.length * 2);
  gl.drawArrays(gl.POINTS, 0, segs.length * 2);
};
