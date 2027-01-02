import type { ComposeErrorCode, ComposeExitCode } from './types.ts';

/** Descriptor metadata for a `ComposeErrorCode` entry. */
export interface ComposeErrorDescriptor {
  readonly code: ComposeErrorCode;
  readonly message: string;
  readonly exitCode: ComposeExitCode;
}

/** Exhaustive frozen descriptor registry for `ComposeErrorCode`. */
export const COMPOSE_ERROR_REGISTRY: Readonly<Record<ComposeErrorCode, ComposeErrorDescriptor>> =
  Object.freeze({
    'config-error': Object.freeze({
      code: 'config-error',
      message: 'aiContext.compose configuration is invalid.',
      exitCode: 2,
    }),
    'source-missing': Object.freeze({
      code: 'source-missing',
      message: 'Required compose source artifact is missing.',
      exitCode: 1,
    }),
    'unsafe-output': Object.freeze({
      code: 'unsafe-output',
      message: 'Composed output contains unsafe workstation paths or secrets.',
      exitCode: 1,
    }),
    'self-check-failed': Object.freeze({
      code: 'self-check-failed',
      message: 'Composed output failed verbatim self-check verification.',
      exitCode: 1,
    }),
    'resolution-failed': Object.freeze({
      code: 'resolution-failed',
      message: 'Rule or RFC manifest resolution failed during compose.',
      exitCode: 1,
    }),
  });
