import { PACKAGED_APP_PROTOCOLS } from '../constants/basePathConstants.ts';
import type { ResolveBasePathOptions } from '../types.ts';
import { getSafeRuntimeGlobal } from './getSafeRuntimeGlobal.ts';

/**
 * Returns true if the given URL protocol belongs to a packaged local app container
 * (such as `file:` on Tizen `.wgt` / WebOS `.ipk` or `app:`).
 */
export const isPackagedAppProtocol = (
  protocol: string | null | undefined,
): boolean => {
  if (!protocol) {
    return false;
  }
  const normalized = protocol.trim().toLowerCase();
  return PACKAGED_APP_PROTOCOLS.indexOf(normalized) !== -1;
};

/**
 * Detects whether the current runtime is executing from a packaged local bundle
 * (`file:`, `app:`, `widget:`, etc.) rather than an HTTP/HTTPS origin.
 */
export const isPackagedAppRuntime = (
  options: ResolveBasePathOptions = {},
): boolean => {
  const runtimeGlobal = getSafeRuntimeGlobal(options.runtimeGlobal);
  const protocol =
    options.protocol ??
    (runtimeGlobal.location ? runtimeGlobal.location.protocol : undefined);
  return isPackagedAppProtocol(protocol);
};
