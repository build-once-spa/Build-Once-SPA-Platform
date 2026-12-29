import {
  getSafeRuntimeGlobal,
  isPackagedAppRuntime,
  resolveBasePath,
  toPublicPath,
} from './resolveBasePath.ts';
import type { WebpackPublicPathOptions } from './types.ts';

declare let __webpack_public_path__: string;

/**
 * Dynamically configures Webpack's runtime `__webpack_public_path__` before any
 * async chunks or dynamic `import()` modules execute.
 *
 * - On hosted HTTPS/HTTP origins, resolves `'/'` or `'<basePath>/'`.
 * - Inside packaged Smart TV containers (`file:`, `app:`, `widget:`), resolves `'./'`
 *   so chunks load relative to the packaged bundle rather than the device root filesystem.
 *
 * IMPORTANT: Call this as the very first statement in your Webpack entry file
 * (`src/index.ts`), then dynamically `import('./bootstrap')`.
 */
export const setWebpackPublicPath = (
  options: WebpackPublicPathOptions = {},
): string => {
  const packagedApp = isPackagedAppRuntime(options);
  const basePath =
    options.basePath !== undefined
      ? options.basePath
      : resolveBasePath(options);

  const publicPath = toPublicPath(basePath, { packagedApp });
  const runtimeGlobal = getSafeRuntimeGlobal(options.runtimeGlobal);

  runtimeGlobal.__webpack_public_path__ = publicPath;

  if (!options.runtimeGlobal) {
    try {
      __webpack_public_path__ = publicPath;
    } catch (err: unknown) {
      // Outside a Webpack bundle (e.g. Node unit tests or Vite), the free
      // variable is undeclared and throws ReferenceError, which is safely ignored.
      if (!(err instanceof ReferenceError)) {
        throw err;
      }
    }
  }

  return publicPath;
};
