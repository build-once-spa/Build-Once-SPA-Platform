/** Policy configuration for 3-class `engines` / `devEngines` runtime validation (`#487`). */
export interface RuntimeEnginesPolicyConfig {
  readonly enabled?: boolean;
  readonly nativeAddonAllowlist?: readonly string[];
  readonly minNodeLtsMajor?: number;
  readonly minCliNodeRange?: string;
  readonly classAAllowEnginesPackages?: readonly string[];
}

/** Fully resolved 3-class `engines` / `devEngines` runtime policy. */
export interface ResolvedRuntimeEnginesPolicyConfig {
  readonly enabled: boolean;
  readonly nativeAddonAllowlist: readonly string[];
  readonly minNodeLtsMajor: number;
  readonly minCliNodeRange: string;
  readonly classAAllowEnginesPackages: readonly string[];
}
