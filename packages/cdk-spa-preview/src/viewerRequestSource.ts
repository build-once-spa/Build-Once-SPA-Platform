import { VIEWER_REQUEST_POLICIES_TEMPLATE } from './viewerRequest/accessAndCanaryTemplate.ts';
import { normalizeViewerRequestConfig } from './viewerRequest/config.ts';
import { VIEWER_REQUEST_HANDLER_TEMPLATE } from './viewerRequest/handlerTemplate.ts';
import { VIEWER_REQUEST_HELPERS_TEMPLATE } from './viewerRequest/helpersTemplate.ts';
import type { ViewerRequestFunctionOptions } from './viewerRequest/types.ts';

export type { CanaryRoutingConfig, PreviewAccessControlConfig, ViewerRequestFunctionOptions } from './viewerRequest/types.ts';

export const createViewerRequestFunctionCode = (
  input: readonly string[] | ViewerRequestFunctionOptions = [
    'previews',
    'releases',
  ],
): string => {
  const { roots, accessConfig, canaryConfig } =
    normalizeViewerRequestConfig(input);

  return [
    `const SUBPATH_ROOTS = ${JSON.stringify(roots)};`,
    `const PREVIEW_ACCESS = ${JSON.stringify(accessConfig)};`,
    `const CANARY_CONFIG = ${JSON.stringify(canaryConfig)};`,
    VIEWER_REQUEST_HELPERS_TEMPLATE,
    VIEWER_REQUEST_POLICIES_TEMPLATE,
    VIEWER_REQUEST_HANDLER_TEMPLATE,
  ].join('\n\n');
};
