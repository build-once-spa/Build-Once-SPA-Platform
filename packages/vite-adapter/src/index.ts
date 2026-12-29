import {
  getSafeRuntimeGlobal,
  isPackagedAppRuntime,
  resolveBasePath,
  resolveStaticAssetUrl,
  transformAppShellHtml,
} from '@build-once-spa/runtime-base-path';
import {
  DEFAULT_RESOLVER_GLOBAL,
  assertSafeIdentifier,
  createViteRuntimeBootstrapScript,
} from './bootstrapScript.ts';
import {
  extractModulePreloadHrefs,
  rewriteStaticPreloadTags,
} from './htmlPreloadRewrite.ts';
import type {
  BuildOnceSpaViteOptions,
  BuildOnceVitePluginOptions,
  InstallViteAssetResolverOptions,
  ViteHtmlTagDescriptor,
  VitePluginLike,
  ViteRenderBuiltUrlContext,
  ViteRenderBuiltUrlResult,
} from './types.ts';

export { createViteRuntimeBootstrapScript };
export type {
  BuildOnceSpaViteOptions,
  BuildOnceVitePluginOptions,
  InstallViteAssetResolverOptions,
  ViteHtmlTagDescriptor,
  VitePluginLike,
  ViteRenderBuiltUrlContext,
  ViteRenderBuiltUrlResult,
};

/**
 * Creates a Vite `experimental.renderBuiltUrl` handler pairing build-once
 * static assets with runtime base-path resolution.
 */
export const createRenderBuiltUrl = (
  options: BuildOnceVitePluginOptions = {},
): (
  filename: string,
  context: ViteRenderBuiltUrlContext,
) => ViteRenderBuiltUrlResult => {
  const resolverName = assertSafeIdentifier(
    options.resolverGlobalName ?? DEFAULT_RESOLVER_GLOBAL,
  );

  return (filename: string, context: ViteRenderBuiltUrlContext) => {
    if (context.ssr || context.hostType === 'css' || context.hostType === 'html') {
      return { relative: true };
    }
    return {
      runtime: `(typeof window!=="undefined"&&typeof window.${resolverName}==="function"?window.${resolverName}(${JSON.stringify(filename)}):${JSON.stringify(`./${filename.replace(/^\/+/, '')}`)})`,
    };
  };
};

/**
 * Drop-in Vite plugin enabling build-once runtime base-path resolution for
 * SPAs deployed to S3/CloudFront subpaths or packaged Smart TV containers.
 */
export const buildOnceSpaVitePlugin = (
  options: BuildOnceVitePluginOptions = {},
): VitePluginLike => {
  const resolverName = assertSafeIdentifier(
    options.resolverGlobalName ?? DEFAULT_RESOLVER_GLOBAL,
  );
  const renderBuiltUrl = createRenderBuiltUrl(options);
  const bootstrapScript = createViteRuntimeBootstrapScript(options);

  return {
    name: 'build-once-spa-runtime-base-path',
    enforce: 'post',
    config() {
      return {
        base: './',
        experimental: { renderBuiltUrl },
      };
    },
    transformIndexHtml(html: string) {
      let nextHtml = html;

      if (options.appShell) {
        const extractedPreloads = extractModulePreloadHrefs(html);
        const mergedPreloads = [...(options.appShell.modulePreloads ?? []), ...extractedPreloads];
        nextHtml = transformAppShellHtml(html, {
          ...options.appShell,
          ...(mergedPreloads.length > 0 ? { modulePreloads: mergedPreloads } : {}),
        });
      }

      return {
        html: rewriteStaticPreloadTags(nextHtml, resolverName),
        tags: [{ tag: 'script', children: bootstrapScript, injectTo: 'head-prepend' }],
      };
    },
  };
};

/**
 * Installs the Vite asset resolver on the current runtime global.
 */
export const installViteAssetResolver = (
  options: InstallViteAssetResolverOptions = {},
): (filename: string) => string => {
  const resolverName = assertSafeIdentifier(
    options.resolverGlobalName ?? DEFAULT_RESOLVER_GLOBAL,
  );
  const runtimeGlobal = options.runtimeGlobal ?? getSafeRuntimeGlobal();
  const basePath = resolveBasePath(options);
  const packaged = isPackagedAppRuntime({ runtimeGlobal });

  const { override: _ignoredOverride, ...restOptions } = options;
  const resolver = (filename: string): string =>
    resolveStaticAssetUrl(filename, {
      ...restOptions,
      runtimeGlobal,
      ...(packaged ? {} : { override: basePath }),
    });

  runtimeGlobal.__BUILD_ONCE_BASE_PATH__ = basePath;
  Object.assign(runtimeGlobal, { [resolverName]: resolver });
  return resolver;
};
