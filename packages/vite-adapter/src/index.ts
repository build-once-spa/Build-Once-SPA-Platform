import {
  getSafeRuntimeGlobal,
  isPackagedAppRuntime,
  resolveBasePath,
  resolveStaticAssetUrl,
} from '@build-once-spa/runtime-base-path';
import {
  DEFAULT_RESOLVER_GLOBAL,
  assertSafeIdentifier,
  createViteRuntimeBootstrapScript,
} from './bootstrapScript.ts';
import type {
  BuildOnceVitePluginOptions,
  InstallViteAssetResolverOptions,
  ViteHtmlTagDescriptor,
  VitePluginLike,
  ViteRenderBuiltUrlContext,
  ViteRenderBuiltUrlResult,
} from './types.ts';

export { createViteRuntimeBootstrapScript };
export type {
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
export function createRenderBuiltUrl(
  options: BuildOnceVitePluginOptions = {},
): (
  filename: string,
  context: ViteRenderBuiltUrlContext,
) => ViteRenderBuiltUrlResult {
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
}

function rewriteStaticPreloadTags(html: string, resolverName: string): string {
  const withScripts = html.replace(
    /<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']\.\/([^"']+\.js)["'][^>]*><\/script>/gi,
    (_match, relPath: string) =>
      `<script>(function(){var s=document.createElement('script');s.type='module';s.src=window.${resolverName}(${JSON.stringify(relPath)});document.head.appendChild(s);})();</script>`,
  );

  return withScripts.replace(
    /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']\.\/([^"']+\.css)["'][^>]*\/?>/gi,
    (_match, relPath: string) =>
      `<script>(function(){var l=document.createElement('link');l.rel='stylesheet';l.href=window.${resolverName}(${JSON.stringify(relPath)});document.head.appendChild(l);})();</script>`,
  );
}

/**
 * Drop-in Vite plugin enabling build-once runtime base-path resolution for
 * SPAs deployed to S3/CloudFront subpaths or packaged Smart TV containers.
 */
export function buildOnceSpaVitePlugin(
  options: BuildOnceVitePluginOptions = {},
): VitePluginLike {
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
      return {
        html: rewriteStaticPreloadTags(html, resolverName),
        tags: [{ tag: 'script', children: bootstrapScript, injectTo: 'head-prepend' }],
      };
    },
  };
}

/**
 * Installs the Vite asset resolver on the current runtime global.
 */
export function installViteAssetResolver(
  options: InstallViteAssetResolverOptions = {},
): (filename: string) => string {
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
}
