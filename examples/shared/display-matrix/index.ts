export { escapeHtml } from './domUtils.ts';
export { bindContainerDisplayMatrix } from './bindDisplayMatrix.ts';
export type {
  DisplayMatrixBindOptions,
  DisplayMatrixController,
  DisplayMatrixResizeEntryLike,
  DisplayMatrixResizeObserverLike,
  DisplayMatrixTargetElement,
} from './domUtils.ts';
export { DISPLAY_MATRIX_STYLES } from './displayMatrixStyles.ts';
export {
  containerWidthToScale,
  detectDisplayDeviceContext,
  parseLayoutQueryParams,
  resolveDisplayLayout,
  scaleToContainerWidth,
} from './displayMatrix.ts';
export {
  DISPLAY_LAYOUT_MATRIX,
  DISPLAY_SCALE_MAX_WIDTH,
  DISPLAY_SCALE_MIN_WIDTH,
  isDisplayLayoutMode,
} from './matrixSpec.ts';
export type {
  ClientClass,
  ContainerDimensions,
  DisplayDeviceContext,
  DisplayLayoutMode,
  DisplayLayoutSpec,
  HeroDensity,
  InputMode,
  LayoutDensity,
  LayoutOverrideSource,
  NavChromeKind,
  ParsedLayoutQuery,
  ResolveDisplayLayoutOptions,
  ResolvedDisplayLayout,
} from './types.ts';
