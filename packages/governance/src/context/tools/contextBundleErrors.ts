/** Stable failure codes for portable bundle generation. */
export type ContextBundleErrorCode = 'source-missing' | 'unsafe-output';

/** Metadata descriptor coupled to each `ContextBundleErrorCode`. */
export interface ContextBundleErrorDescriptor {
  readonly code: ContextBundleErrorCode;
  readonly title: string;
  readonly defaultMessage: string;
  readonly remediation: string;
}

/** Exhaustive frozen descriptor registry for `ContextBundleErrorCode`. */
export const CONTEXT_BUNDLE_ERROR_REGISTRY: Readonly<
  Record<ContextBundleErrorCode, ContextBundleErrorDescriptor>
> = Object.freeze({
  'source-missing': Object.freeze({
    code: 'source-missing',
    title: 'Bundle Source Missing',
    defaultMessage: 'Configured bundle source file, directory, or section is missing.',
    remediation: 'Verify aiContext.bundle.sections paths exist on disk.',
  }),
  'unsafe-output': Object.freeze({
    code: 'unsafe-output',
    title: 'Unsafe Bundle Output',
    defaultMessage: 'Generated bundle output contains absolute workstation paths or secrets.',
    remediation: 'Remove secrets and sanitize absolute workstation paths before emitting.',
  }),
});

/** Deterministic failure raised when bundle inputs or output violate the contract. */
export class ContextBundleError extends Error {
  readonly code: ContextBundleErrorCode;
  readonly path: string;
  readonly descriptor: ContextBundleErrorDescriptor;

  constructor(code: ContextBundleErrorCode, targetPath: string, message?: string) {
    const descriptor = CONTEXT_BUNDLE_ERROR_REGISTRY[code];
    super(message ?? descriptor.defaultMessage);
    this.name = 'ContextBundleError';
    this.code = code;
    this.path = targetPath;
    this.descriptor = descriptor;
  }
}
