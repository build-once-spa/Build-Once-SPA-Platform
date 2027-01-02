import { PHANTOM_SIZE, renderPhantomTo2dCanvas } from '../sheppLogan.ts';
import type { SliceViewerSettings } from '#bio/shared/types';
import {
  SLICE_FRAG_SRC,
  SLICE_VERT_SRC,
  compileSliceShader,
  lutToInt,
  packUint16ToRgba,
} from './webglSliceShaders.ts';

/** Active controller for the WebGL 16-bit medical slice viewer with automatic Canvas 2D fallback. */
export interface SliceViewerHandle {
  readonly backend: 'webgl' | 'canvas-2d';
  update(phantom: Uint16Array, settings: SliceViewerSettings): void;
  dispose(): void;
}

/** Mounts the GLSL 16-bit Shepp-Logan shader viewer or falls back seamlessly to Canvas 2D software rendering. */
export const mountMedicalSliceViewer = (
  canvas: HTMLCanvasElement | null,
  initialPhantom: Uint16Array,
  initialSettings: SliceViewerSettings,
): SliceViewerHandle => {
  if (!canvas) {
    return { backend: 'canvas-2d', update: () => { }, dispose: () => { } };
  }

  canvas.width = PHANTOM_SIZE;
  canvas.height = PHANTOM_SIZE;
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });

  if (!gl) {
    renderPhantomTo2dCanvas(canvas, initialPhantom, initialSettings);
    return {
      backend: 'canvas-2d',
      update: (phantom, settings) => renderPhantomTo2dCanvas(canvas, phantom, settings),
      dispose: () => { },
    };
  }

  const vs = compileSliceShader(gl, gl.VERTEX_SHADER, SLICE_VERT_SRC);
  const fs = compileSliceShader(gl, gl.FRAGMENT_SHADER, SLICE_FRAG_SRC);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !prog) {
    renderPhantomTo2dCanvas(canvas, initialPhantom, initialSettings);
    return {
      backend: 'canvas-2d',
      update: (phantom, settings) => renderPhantomTo2dCanvas(canvas, phantom, settings),
      dispose: () => { },
    };
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1,
    -1,
    1,
    -1,
    -1,
    1,
    1,
    1,
  ]), gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uTex = gl.getUniformLocation(prog, 'u_tex');
  const uLow = gl.getUniformLocation(prog, 'u_low');
  const uInvW = gl.getUniformLocation(prog, 'u_invWidth');
  const uLut = gl.getUniformLocation(prog, 'u_lut');
  const uTexel = gl.getUniformLocation(prog, 'u_texel');

  const draw = (phantom: Uint16Array, settings: SliceViewerSettings): void => {
    const rgba = packUint16ToRgba(phantom);
    gl.useProgram(prog);
    gl.viewport(0, 0, PHANTOM_SIZE, PHANTOM_SIZE);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PHANTOM_SIZE, PHANTOM_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.uniform1i(uTex, 0);

    const lowNorm = (settings.windowLevel - settings.windowWidth / 2) / 65535;
    const invWidthNorm = 65535 / Math.max(1, settings.windowWidth);
    gl.uniform1f(uLow, lowNorm);
    gl.uniform1f(uInvW, invWidthNorm);
    gl.uniform1i(uLut, lutToInt(settings.lut));
    gl.uniform2f(uTexel, 1 / PHANTOM_SIZE, 1 / PHANTOM_SIZE);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  draw(initialPhantom, initialSettings);

  return {
    backend: 'webgl',
    update: draw,
    dispose: () => {
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
};
