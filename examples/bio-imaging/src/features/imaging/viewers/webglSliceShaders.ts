import type { ColormapLut } from '#bio/shared/types';

/** Fullscreen quad vertex shader for the 16-bit medical slice viewer. */
export const SLICE_VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/** 16-bit RG-packed WW/WL + Viridis/Thermal/Sobel GPU fragment shader. */
export const SLICE_FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_tex;
uniform float u_low;
uniform float u_invWidth;
uniform int u_lut;
uniform vec2 u_texel;
varying vec2 v_uv;

float sampleWin(vec2 uv) {
  vec4 c = texture2D(u_tex, clamp(uv, 0.0, 1.0));
  float raw01 = (c.r * 256.0 + c.g) / 257.0;
  return clamp((raw01 - u_low) * u_invWidth, 0.0, 1.0);
}

vec3 applyLut(float x, int mode) {
  if (mode == 0) return vec3(x);
  if (mode == 2) {
    return vec3(clamp(x * 2.1, 0.0, 1.0), clamp((x - 0.35) * 1.9, 0.0, 1.0), clamp((x - 0.72) * 3.4, 0.0, 1.0));
  }
  if (mode == 3) {
    return vec3(x * 0.29, clamp(x * 1.4, 0.0, 1.0) * 0.92, clamp(x * 1.6, 0.0, 1.0));
  }
  return vec3(
    clamp(0.267 + x * (0.004 + x * 0.72), 0.0, 1.0),
    clamp(0.005 + x * (0.87 + x * 0.04), 0.0, 1.0),
    clamp(0.329 + x * (0.45 - x * 0.65), 0.0, 1.0)
  );
}

void main() {
  float val = sampleWin(v_uv);
  if (u_lut == 3) {
    float tl = sampleWin(v_uv + vec2(-u_texel.x, -u_texel.y));
    float tc = sampleWin(v_uv + vec2(0.0, -u_texel.y));
    float tr = sampleWin(v_uv + vec2(u_texel.x, -u_texel.y));
    float ml = sampleWin(v_uv + vec2(-u_texel.x, 0.0));
    float mr = sampleWin(v_uv + vec2(u_texel.x, 0.0));
    float bl = sampleWin(v_uv + vec2(-u_texel.x, u_texel.y));
    float bc = sampleWin(v_uv + vec2(0.0, u_texel.y));
    float br = sampleWin(v_uv + vec2(u_texel.x, u_texel.y));
    float gx = -tl + tr - 2.0 * ml + 2.0 * mr - bl + br;
    float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
    val = clamp(length(vec2(gx, gy)), 0.0, 1.0);
  }
  gl_FragColor = vec4(applyLut(val, u_lut), 1.0);
}
`;

/** Maps a named colormap LUT to its GLSL uniform integer ID. */
export const lutToInt = (lut: ColormapLut): number => {
  if (lut === 'grayscale') return 0;
  if (lut === 'viridis') return 1;
  if (lut === 'thermal') return 2;
  return 3;
};

/** Packs a 16-bit Uint16Array slice into high/low RG channels inside an RGBA byte buffer. */
export const packUint16ToRgba = (phantom: Uint16Array): Uint8Array => {
  const rgba = new Uint8Array(phantom.length * 4);
  for (let i = 0; i < phantom.length; i += 1) {
    const v = phantom[i] ?? 0;
    const off = i * 4;
    rgba[off] = (v >>> 8) & 0xff;
    rgba[off + 1] = v & 0xff;
    rgba[off + 2] = 0;
    rgba[off + 3] = 255;
  }
  return rgba;
};

/** Compiles a WebGL vertex or fragment shader, returning null on compile error. */
export const compileSliceShader = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};
