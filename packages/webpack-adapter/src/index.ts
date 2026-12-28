import {
  DEFAULT_WEBPACK_RESOLVER_GLOBAL,
  assertSafeWebpackIdentifier,
  createWebpackRuntimeBootstrapScript,
} from './bootstrapScript.ts';
import {
  transformWebpackHtmlAssets,
  transformWebpackHtmlDocument,
} from './htmlTransform.ts';
import type {
  BuildOnceSpaWebpackPluginOptions,
  WebpackAssetSourceLike,
  WebpackCompilationLike,
  WebpackCompilerLike,
} from './types.ts';

export {
  DEFAULT_WEBPACK_RESOLVER_GLOBAL,
  assertSafeWebpackIdentifier,
  createWebpackRuntimeBootstrapScript,
  transformWebpackHtmlAssets,
  transformWebpackHtmlDocument,
};
export type {
  BuildOnceSpaWebpackPluginOptions,
  WebpackAssetSourceLike,
  WebpackCompilationLike,
  WebpackCompilerLike,
};

const DEFAULT_PROCESS_ASSETS_STAGE_SUMMARIZE = 1000;

/**
 * Webpack 5 plugin wiring runtime base-path bootstrap (`__webpack_public_path__`)
 * and `transformAppShellHtml` into `compilation.hooks.processAssets`.
 */
export class BuildOnceSpaWebpackPlugin {
  private readonly options: BuildOnceSpaWebpackPluginOptions;

  constructor(options: BuildOnceSpaWebpackPluginOptions = {}) {
    assertSafeWebpackIdentifier(
      options.resolverGlobalName ?? DEFAULT_WEBPACK_RESOLVER_GLOBAL,
    );
    this.options = options;
  }

  /** Registers the `processAssets` HTML transform hook on the Webpack compiler. */
  public apply(compiler: WebpackCompilerLike): void {
    const stage =
      compiler.webpack?.Compilation?.PROCESS_ASSETS_STAGE_SUMMARIZE ??
      DEFAULT_PROCESS_ASSETS_STAGE_SUMMARIZE;

    compiler.hooks.thisCompilation.tap('BuildOnceSpaWebpackPlugin', (compilation) => {
      compilation.hooks.processAssets.tap(
        { name: 'BuildOnceSpaWebpackPlugin', stage },
        () => {
          transformWebpackHtmlAssets(compilation, this.options, compiler);
        },
      );
    });
  }
}
