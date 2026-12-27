import type {
  AppShellTransformOptions,
  BasePathPattern,
} from '@build-once-spa/runtime-base-path';

/** Minimal Webpack asset source interface read or replaced during `processAssets`. */
export interface WebpackAssetSourceLike {
  source(): string | Uint8Array;
  size?(): number;
}

/** Structural subset of Webpack 5's `Compilation` hooks and asset update APIs. */
export interface WebpackCompilationLike {
  assets: Record<string, WebpackAssetSourceLike | undefined>;
  hooks: {
    processAssets: {
      tap(
        options: string | { name: string; stage?: number },
        fn: (assets: Record<string, WebpackAssetSourceLike | undefined>) => void,
      ): void;
    };
  };
  updateAsset?: (file: string, newSource: WebpackAssetSourceLike) => void;
}

/** Structural subset of Webpack 5's `Compiler` passed to `BuildOnceSpaWebpackPlugin.apply`. */
export interface WebpackCompilerLike {
  webpack?: {
    Compilation?: {
      PROCESS_ASSETS_STAGE_SUMMARIZE?: number;
    };
    sources?: {
      RawSource?: new (value: string) => WebpackAssetSourceLike;
    };
  };
  hooks: {
    thisCompilation: {
      tap(name: string, fn: (compilation: WebpackCompilationLike) => void): void;
    };
  };
}

/** Configuration options for `BuildOnceSpaWebpackPlugin` and its runtime HTML transforms. */
export interface BuildOnceSpaWebpackPluginOptions {
  /** Mount prefix patterns matched at runtime against `window.location.pathname`. */
  mountPatterns?: readonly BasePathPattern[];
  /** Fallback base path when no pattern matches. Defaults to `'/'`. */
  defaultBasePath?: string;
  /** `<meta name="...">` override tag name. Defaults to `'app-base-path'`. */
  metaTagName?: string;
  /** Global asset resolver function name. Defaults to `'__BUILD_ONCE_RESOLVE_ASSET__'`. */
  resolverGlobalName?: string;
  /** Inject `<base href="<resolvedBasePath>/">` for hosted HTTP/HTTPS mounts (default: `true`). */
  injectBaseTag?: boolean;
  /** Protocols treated as packaged Smart TV / mobile containers. */
  packagedProtocols?: readonly string[];
  /** Inject synchronous runtime base-path + `__webpack_public_path__` bootstrap script (default: `true`). */
  injectBootstrap?: boolean;
  /** Optional build-time app-shell HTML transform (`'prerender'`, `'delayed'`, or `'canvas-only'`). */
  appShell?: AppShellTransformOptions;
  /** Regex matching emitted HTML asset filenames to transform (defaults to `/\.html$/i`). */
  htmlAssetPattern?: RegExp;
}
