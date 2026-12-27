export { escapeBioHtml, renderSliceViewerSection } from './sliceSection.ts';
export { PHANTOM_SIZE, generateSheppLoganPhantom, mapIntensityToRgb, renderPhantomTo2dCanvas } from './sheppLogan.ts';
export {
  FRAG_HELIX,
  VERT_HELIX,
  buildHelixSegments,
  drawHelix2dFallback,
  type HelixSegment,
} from './viewers/helixGeometry.ts';
export { mountDnaHelixViewer, type HelixViewerHandle } from './viewers/webglHelixViewer.ts';
export { mountMedicalSliceViewer, type SliceViewerHandle } from './viewers/webglSliceViewer.ts';
