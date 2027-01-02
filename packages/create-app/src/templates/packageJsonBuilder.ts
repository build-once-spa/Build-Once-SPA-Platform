import { SPA_BUNDLER } from '#create-app/config';
import { PLATFORM_VERSIONS } from '#create-app/presets';
import type { ResolvedScaffoldConfig } from '#create-app/types';

const buildDependencies = (config: ResolvedScaffoldConfig): Record<string, string> => {
  const deps: Record<string, string> = {
    '@build-once-spa/client-router': PLATFORM_VERSIONS.clientRouter,
    '@build-once-spa/runtime-base-path': PLATFORM_VERSIONS.runtimeBasePath,
  };

  if (config.framework === 'react') {
    deps['@build-once-spa/react'] = PLATFORM_VERSIONS.reactAdapter;
    deps['react'] = '^19.1.0';
    deps['react-dom'] = '^19.1.0';
  } else if (config.framework === 'vue') {
    deps['@build-once-spa/vue'] = PLATFORM_VERSIONS.vueAdapter;
    deps['vue'] = '^3.5.13';
  }

  return deps;
};

const buildDevDependencies = (config: ResolvedScaffoldConfig): Record<string, string> => {
  const devDeps: Record<string, string> = {
    '@build-once-spa/governance': PLATFORM_VERSIONS.governance,
    typescript: '^5.7.2',
  };

  if (config.framework === 'react') {
    devDeps['@types/react'] = '^19.1.2';
    devDeps['@types/react-dom'] = '^19.1.2';
  }

  if (config.bundler === SPA_BUNDLER.VITE) {
    devDeps['@build-once-spa/vite'] = PLATFORM_VERSIONS.viteAdapter;
    devDeps['vite'] = '^6.2.0';
    if (config.framework === 'react') devDeps['@vitejs/plugin-react'] = '^4.3.4';
    if (config.framework === 'vue') devDeps['@vitejs/plugin-vue'] = '^5.2.1';
  } else if (config.bundler === SPA_BUNDLER.WEBPACK) {
    devDeps['@build-once-spa/webpack'] = PLATFORM_VERSIONS.webpackAdapter;
    devDeps['html-webpack-plugin'] = '^5.6.3';
    devDeps['ts-loader'] = '^9.5.1';
    devDeps['webpack'] = '^5.97.1';
    devDeps['webpack-cli'] = '^6.0.1';
    devDeps['webpack-dev-server'] = '^5.2.0';

    if (config.framework === 'vue') devDeps['vue-loader'] = '^17.4.2';
  }

  if (config.deploy !== 'none') {
    devDeps['@build-once-spa/deploy-cli'] = PLATFORM_VERSIONS.deployCli;
    if (config.deploy === 'aws-cdk') {
      devDeps['@build-once-spa/cdk-spa-preview'] = PLATFORM_VERSIONS.cdkSpaPreview;
    }
  }

  if (config.agentic === 'base') {
    devDeps['@build-once-spa/agentic'] = PLATFORM_VERSIONS.agentic;
  }

  return devDeps;
};

const buildScripts = (config: ResolvedScaffoldConfig): Record<string, string> => {
  const buildCmd =
    config.bundler === SPA_BUNDLER.VITE
      ? 'vite build'
      : config.bundler === SPA_BUNDLER.WEBPACK
        ? 'webpack --mode production'
        : 'tsc && cp index.html dist/index.html && cp version.json dist/version.json';

  const devCmd =
    config.bundler === SPA_BUNDLER.VITE
      ? 'vite'
      : config.bundler === SPA_BUNDLER.WEBPACK
        ? 'webpack serve --mode development'
        : 'tsc --watch';

  const scripts: Record<string, string> = {
    dev: devCmd,
    typecheck: 'tsc --noEmit',
    build: buildCmd,
    test: 'node --test src/__tests__/*.test.ts',
    lint: 'build-once-gov lint --root .',
    'quality:check': 'build-once-gov check-quality --root .',
  };

  if (config.deploy !== 'none') {
    scripts['deploy:plan'] = `build-once-spa plan --dist dist --target ${config.deploy}`;
  }

  return scripts;
};

/** Generates the deterministic `package.json` string for a scaffolded SPA. */
export const buildPackageJson = (config: ResolvedScaffoldConfig): string => {
  const pkg = {
    name: config.appName,
    version: '0.1.0',
    private: true,
    type: 'module',
    engines: {
      node: '>=22.18.0',
    },
    scripts: buildScripts(config),
    dependencies: buildDependencies(config),
    devDependencies: buildDevDependencies(config),
  };

  return `${JSON.stringify(pkg, null, 2)}\n`;
};
