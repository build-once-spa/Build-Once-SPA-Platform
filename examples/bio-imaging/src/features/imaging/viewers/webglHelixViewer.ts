import { prefersReducedMotion } from '#shared';
import { buildHelixSegments, drawHelix2dFallback } from './helixGeometry.ts';
import { createHelixProgram, drawHelixWebgl } from './helixWebgl.ts';

/** Active controller for the interactive 3D B-DNA double helix renderer (WebGL + Canvas 2D fallback). */
export interface HelixViewerHandle {
  readonly backend: 'webgl' | 'canvas-2d';
  setSequence(dna: string, highlightCodonIndex: number): void;
  dispose(): void;
}

/** Mounts an interactive 3D B-DNA double helix (drag-to-orbit, reduced-motion aware, WebGL + 2D fallback). */
export const mountDnaHelixViewer = (
  canvas: HTMLCanvasElement | null,
  initialDna: string,
  initialCodonIndex: number,
): HelixViewerHandle => {
  if (!canvas) {
    return { backend: 'canvas-2d', setSequence: () => { }, dispose: () => { } };
  }

  canvas.width = 420;
  canvas.height = 300;
  let segs = buildHelixSegments(initialDna, initialCodonIndex);
  let yaw = 0.55;
  let pitch = 0.22;

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;

  const reducedMotion = prefersReducedMotion();
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  const glRes = gl ? createHelixProgram(gl) : null;
  const backend: 'webgl' | 'canvas-2d' = gl && glRes ? 'webgl' : 'canvas-2d';

  const paint = (): void => {
    if (backend === 'webgl' && gl && glRes) {
      drawHelixWebgl(gl, glRes.program, glRes.vbo, canvas, segs, yaw, pitch);
    } else {
      drawHelix2dFallback(canvas, segs, yaw, pitch);
    }
  };

  const onDown = (e: PointerEvent): void => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e: PointerEvent): void => {
    if (!dragging) return;
    yaw += (e.clientX - lastX) * 0.012;
    pitch = Math.max(-1.1, Math.min(1.1, pitch + (e.clientY - lastY) * 0.01));
    lastX = e.clientX;
    lastY = e.clientY;
    paint();
  };
  const onUp = (): void => { dragging = false; };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const tick = (): void => {
    if (!dragging && !reducedMotion) {
      yaw += 0.01;
      paint();
    }
    if (!reducedMotion && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  };

  paint();
  if (!reducedMotion && typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tick);
  }

  return {
    backend,
    setSequence: (dna, highlightCodonIndex) => {
      segs = buildHelixSegments(dna, highlightCodonIndex);
      paint();
    },
    dispose: () => {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (gl && glRes) {
        gl.deleteBuffer(glRes.vbo);
        gl.deleteProgram(glRes.program);
      }
    },
  };
};
