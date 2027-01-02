import type {
  ResolvedTargetSpec,
  TargetLanguage,
  TargetRuntime,
  TargetSpec,
} from './types.ts';
export { RFC_POLYGLOT_DOC, WEB_AND_PYTHON_TYPING_RULES } from './targetMatrixRules.ts';

/** Default runtime chosen for each language when `target.runtime` is omitted. */
export const DEFAULT_TARGET_RUNTIME_BY_LANGUAGE: Readonly<Record<TargetLanguage, TargetRuntime>> = {
  typescript: 'browser-modern',
  javascript: 'browser-modern',
  python: 'cpython-3.12',
  'csharp-aspnet': 'dotnet-webapi',
  cpp: 'native-desktop',
};

/** Validated matrix of supported runtimes per target language. */
export const SUPPORTED_RUNTIMES_BY_LANGUAGE: Readonly<Record<TargetLanguage, readonly TargetRuntime[]>> = {
  typescript: [
    'browser-modern',
    'browser-es2017-tv',
    'node-esm',
    'react',
    'vue',
    'angular',
    'multi-framework-migration',
  ],
  javascript: ['browser-modern', 'node-esm', 'legacy-mixed'],
  python: [
    'cpython-3.12',
    'pypy',
    'django-web',
    'fastapi',
    'data-ml-pipeline',
    'uv-ruff-strict',
  ],
  'csharp-aspnet': ['dotnet-webapi', 'nservicebus-worker', 'legacy-mvc'],
  cpp: ['native-desktop', 'game-recomp', 'embedded'],
};

/** Checks whether a runtime identifier is valid for the specified target language. */
export const isSupportedRuntimeForLanguage = (language: TargetLanguage, runtime: string): runtime is TargetRuntime => {
  return SUPPORTED_RUNTIMES_BY_LANGUAGE[language].some((item) => item === runtime);
};

/** Resolves and validates a partial `{ language, runtime }` target specification. */
export const resolveTargetSpec = (input?: TargetSpec): ResolvedTargetSpec => {
  const language: TargetLanguage = input?.language ?? 'typescript';
  const runtime = input?.runtime ?? DEFAULT_TARGET_RUNTIME_BY_LANGUAGE[language];

  if (!isSupportedRuntimeForLanguage(language, runtime)) {
    const allowed = SUPPORTED_RUNTIMES_BY_LANGUAGE[language].join(', ');
    throw new Error(`Unsupported runtime "${runtime}" for language "${language}". Allowed: ${allowed}.`);
  }

  return { language, runtime };
};
