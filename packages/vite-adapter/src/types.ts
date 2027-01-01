import type {
  AppShellTransformOptions,
  BasePathPattern,
  ResolveBasePathOptions,
} from '@build-once-spa/runtime-base-path';
import type { ViteBuiltUrlType, ViteHostType } from './viteHostEnums.ts';
import type { ViteHtmlInjectTo, VitePluginEnforce } from './vitePluginEnums.ts';

/** Structural subset of Vite's `experimental.renderBuiltUrl` context passed during build emit. */
export interface ViteRenderBuiltUrlContext {
  hostId: string;
  hostType: ViteHostType;
  type: ViteBuiltUrlType;
  ssr: boolean;
}

export type ViteRenderBuiltUrlResult =
  | string
  | { relative?: boolean; runtime?: string }
  | undefined;

/** Minimal Vite HTML tag descriptor injected by `transformIndexHtml` for bootstrap scripts. */
export interface ViteHtmlTagDescriptor {
  tag: string;
  attrs?: Readonly<Record<string, string | boolean | undefined>>;
  children?: string;
  injectTo?: ViteHtmlInjectTo;
}

/** Zero-dependency Vite plugin contract implemented by `buildOnceSpaVitePlugin`. */
export interface VitePluginLike {
  name: string;
  enforce?: VitePluginEnforce;
  config: () => {
    base: string;
    experimental: {
      renderBuiltUrl: (
        filename: string,
        context: ViteRenderBuiltUrlContext,
      ) => ViteRenderBuiltUrlResult;
    };
  };
  transformIndexHtml: (html: string) => {
    html: string;
    tags: ViteHtmlTagDescriptor[];
  };
}

/** Configuration options for the build-once Vite plugin's runtime asset resolver and `<base>` tag. */
export interface BuildOnceVitePluginOptions {
  /** Mount prefix patterns matched at runtime against `window.location.pathname`. */
  mountPatterns?: readonly BasePathPattern[];
  /** Fallback base path when no pattern matches. Defaults to `'/'`. */
  defaultBasePath?: string;
  /** `<meta name="...">` override tag name. Defaults to `'app-base-path'`. */
  metaTagName?: string;
  /** Global function name used by `experimental.renderBuiltUrl`. Defaults to `'__BUILD_ONCE_RESOLVE_ASSET__'`. */
  resolverGlobalName?: string;
  /** Inject `<base href="<resolvedBasePath>/">` for hosted HTTP/HTTPS mounts (default: `true`). */
  injectBaseTag?: boolean;
  /** Protocols treated as packaged Smart TV / mobile containers. */
  packagedProtocols?: readonly string[];
  /** Optional build-time app-shell HTML transform (`'prerender'`, `'delayed'`, or `'canvas-only'`). */
  appShell?: AppShellTransformOptions;
}

/** Alias for `BuildOnceVitePluginOptions`. */
export type BuildOnceSpaViteOptions = BuildOnceVitePluginOptions;

/** Options for registering the global runtime asset resolver function expected by Vite chunks. */
export interface InstallViteAssetResolverOptions extends ResolveBasePathOptions {
  /** Global function name assigned on the runtime global. Defaults to `'__BUILD_ONCE_RESOLVE_ASSET__'`. */
  resolverGlobalName?: string;
}
