import { transformAppShellHtml } from '@build-once-spa/runtime-base-path';
import { createWebpackRuntimeBootstrapScript } from './bootstrapScript.ts';
import type {
  BuildOnceSpaWebpackPluginOptions,
  WebpackAssetSourceLike,
  WebpackCompilationLike,
  WebpackCompilerLike,
} from './types.ts';

const DEFAULT_HTML_ASSET_PATTERN = /\.html$/i;
const BOOTSTRAP_MARKER_ATTR = 'data-build-once-bootstrap="true"';

const readAssetSourceText = (asset: WebpackAssetSourceLike): string => {
  const raw = asset.source();
  return typeof raw === 'string' ? raw : Buffer.from(raw).toString('utf8');
};

const createTextAssetSource = (
  html: string,
  compiler?: WebpackCompilerLike,
): WebpackAssetSourceLike => {
  const RawSourceCtor = compiler?.webpack?.sources?.RawSource;
  if (typeof RawSourceCtor === 'function') {
    return new RawSourceCtor(html);
  }
  return {
    source: () => html,
    size: () => Buffer.byteLength(html, 'utf8'),
  };
};

const extractWebpackScriptPreloads = (html: string): string[] => {
  const hrefs: string[] = [];

  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js)["'][^>]*>/gi)) {
    if (match[1] && !/^(?:https?:|\/\/)/i.test(match[1])) {
      hrefs.push(match[1]);
    }
  }

  return hrefs;
};

const injectBootstrapScriptTag = (html: string, scriptCode: string): string => {
  if (html.includes(BOOTSTRAP_MARKER_ATTR)) return html;

  const tag = `<script ${BOOTSTRAP_MARKER_ATTR}>${scriptCode}</script>`;
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${tag}`);
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${tag}\n</head>`);
  }
  return `${tag}\n${html}`;
};

/**
 * Applies `transformAppShellHtml` (when configured) and injects the synchronous
 * runtime base-path + `__webpack_public_path__` bootstrap script into an HTML string.
 */
export const transformWebpackHtmlDocument = (
  html: string,
  options: BuildOnceSpaWebpackPluginOptions = {},
): string => {
  let nextHtml = html;

  if (options.appShell) {
    const extracted = extractWebpackScriptPreloads(html);
    const mergedPreloads = [...(options.appShell.modulePreloads ?? []), ...extracted];
    nextHtml = transformAppShellHtml(nextHtml, {
      ...options.appShell,
      ...(mergedPreloads.length > 0 ? { modulePreloads: mergedPreloads } : {}),
    });
  }

  if (options.injectBootstrap !== false) {
    const script = createWebpackRuntimeBootstrapScript(options);
    nextHtml = injectBootstrapScriptTag(nextHtml, script);
  }

  return nextHtml;
};

/**
 * Processes emitted `.html` assets inside a Webpack `compilation.hooks.processAssets`
 * pass, supporting both `HtmlWebpackPlugin` output and standalone HTML assets.
 */
export const transformWebpackHtmlAssets = (
  compilation: WebpackCompilationLike,
  options: BuildOnceSpaWebpackPluginOptions = {},
  compiler?: WebpackCompilerLike,
): string[] => {
  const pattern = options.htmlAssetPattern ?? DEFAULT_HTML_ASSET_PATTERN;
  const transformedFiles: string[] = [];

  for (const [assetName, asset] of Object.entries(compilation.assets)) {
    if (!asset || !pattern.test(assetName)) continue;

    const nextHtml = transformWebpackHtmlDocument(readAssetSourceText(asset), options);
    const nextSource = createTextAssetSource(nextHtml, compiler);

    if (typeof compilation.updateAsset === 'function') {
      compilation.updateAsset(assetName, nextSource);
    } else {
      compilation.assets[assetName] = nextSource;
    }

    transformedFiles.push(assetName);
  }

  return transformedFiles;
};
