import { SPA_BUNDLER } from '#create-app/config';
import type {
  LivingTemplatePresetId,
  ResolvedScaffoldConfig,
  ScaffoldOptions,
  SpaBundler,
  SpaFramework,
} from '#create-app/types';

/** Exact platform package version ranges wired into generated SPAs. */
export const PLATFORM_VERSIONS = {
  runtimeBasePath: '^0.2.1',
  clientRouter: '^0.2.1',
  reactAdapter: '^0.1.4',
  vueAdapter: '^0.1.4',
  viteAdapter: '^0.2.2',
  webpackAdapter: '^0.1.3',
  deployCli: '^0.6.13',
  cdkSpaPreview: '^0.2.1',
  governance: '^0.36.1',
  agentic: '^0.24.0',
} as const;

/** Canonical living template presets mapped to deterministic scaffold options. */
export const LIVING_TEMPLATE_PRESETS: Readonly<Record<LivingTemplatePresetId, ResolvedScaffoldConfig>> = {
  'template-spa-react': {
    appName: 'template-spa-react',
    framework: 'react',
    bundler: SPA_BUNDLER.VITE,
    deploy: 'github-pages',
    governance: 'strict',
    agentic: 'base',
    preset: 'template-spa-react',
  },
  'template-spa-vue': {
    appName: 'template-spa-vue',
    framework: 'vue',
    bundler: SPA_BUNDLER.VITE,
    deploy: 'github-pages',
    governance: 'strict',
    agentic: 'base',
    preset: 'template-spa-vue',
  },
  'template-spa-zero-dep': {
    appName: 'template-spa-zero-dep',
    framework: 'zero-dep',
    bundler: SPA_BUNDLER.TSC_ESM,
    deploy: 'github-pages',
    governance: 'strict',
    agentic: 'base',
    preset: 'template-spa-zero-dep',
  },
};

const VALID_BUNDLERS_BY_FRAMEWORK: Readonly<Record<SpaFramework, readonly SpaBundler[]>> = {
  react: [SPA_BUNDLER.VITE, SPA_BUNDLER.WEBPACK],
  vue: [SPA_BUNDLER.VITE, SPA_BUNDLER.WEBPACK],
  'zero-dep': [SPA_BUNDLER.TSC_ESM, SPA_BUNDLER.VITE],
};

/** Sanitizes an arbitrary folder or user input into a valid npm package name. */
const sanitizePackageName = (rawName: string): string => {
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '');
  return cleaned.length > 0 ? cleaned : 'build-once-spa-app';
};

/** Resolves and validates scaffold options into a deterministic configuration. */
export const resolveScaffoldOptions = (options: ScaffoldOptions): ResolvedScaffoldConfig => {
  const presetBase = options.preset ? LIVING_TEMPLATE_PRESETS[options.preset] : undefined;
  if (options.preset && !presetBase) {
    throw new Error(`Unknown preset "${options.preset}". Expected one of: ${Object.keys(LIVING_TEMPLATE_PRESETS).join(', ')}.`);
  }

  const framework = options.framework ?? presetBase?.framework;
  if (!framework) {
    throw new Error('Missing required --framework <react|vue|zero-dep> (or --preset <id>).');
  }

  const defaultBundler: SpaBundler = framework === 'zero-dep' ? SPA_BUNDLER.TSC_ESM : SPA_BUNDLER.VITE;
  const bundler = options.bundler ?? presetBase?.bundler ?? defaultBundler;
  const allowedBundlers = VALID_BUNDLERS_BY_FRAMEWORK[framework];
  if (!allowedBundlers.includes(bundler)) {
    throw new Error(`Bundler "${bundler}" is not supported for framework "${framework}". Supported: ${allowedBundlers.join(', ')}.`);
  }

  return {
    appName: sanitizePackageName(options.appName ?? presetBase?.appName ?? `my-${framework}-spa`),
    framework,
    bundler,
    deploy: options.deploy ?? presetBase?.deploy ?? 'none',
    governance: options.governance ?? presetBase?.governance ?? 'strict',
    agentic: options.agentic ?? presetBase?.agentic ?? 'none',
    ...(options.preset ? { preset: options.preset } : {}),
  };
};
