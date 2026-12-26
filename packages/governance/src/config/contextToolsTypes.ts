/** Source mapping for one portable context bundle section (`context bundle`). */
export interface ContextBundleSectionConfig {
  readonly kind: 'file' | 'directory' | 'skills';
  readonly path: string;
  readonly heading?: string;
  readonly headingTemplate?: string;
  readonly recursive?: boolean;
  readonly extensions?: readonly string[];
  readonly stripFrontMatter?: boolean;
}

/** Optional portable context bundle generation settings. */
export interface AiContextBundleConfig {
  readonly output?: string;
  readonly header?: string;
  readonly title?: string;
  readonly sections: readonly ContextBundleSectionConfig[];
}

/** One ignored file pair for the duplicate-content gate. */
export interface ContextDuplicateIgnorePair {
  readonly a: string;
  readonly b: string;
}

/** Optional duplicate-content gate settings. */
export interface AiContextDuplicatesConfig {
  readonly roots: readonly string[];
  readonly extensions?: readonly string[];
  readonly minWords?: number;
  readonly jaccardThreshold?: number;
  readonly ignorePairs?: readonly ContextDuplicateIgnorePair[];
  readonly followSymlinks?: boolean;
}
