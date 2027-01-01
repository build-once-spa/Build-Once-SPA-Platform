/**
 * Resolves the target `Document` safely in both browser and SSR/Node environments.
 * Calls `getter(env)` when provided; otherwise falls back to global `document` or `null`.
 */
export const resolveTargetDocument = <TEnv = undefined>(
  getter: ((env: TEnv) => Document | null) | undefined,
  env: TEnv,
): Document | null => {
  if (getter) return getter(env);
  return typeof document !== 'undefined' ? document : null;
};
