import type { ResolveBasePathOptions } from '@build-once-spa/runtime-base-path';
import { HISTORY_MODE } from './constants.ts';
import type {
  CreateClientRouterOptions,
  HistoryMode,
  HistoryModeOption,
  RouterRuntimeGlobalLike,
} from './types.ts';

/** Resolves an explicit runtime global or synthesizes a location from SSR base-resolution options. */
export const resolveEffectiveGlobal = <TView extends string>(
  options: CreateClientRouterOptions<TView>,
): RouterRuntimeGlobalLike | undefined => {
  if (options.runtimeGlobal !== undefined) return options.runtimeGlobal;
  if (options.pathname === undefined && options.protocol === undefined) return undefined;

  return {
    location: {
      ...(options.pathname !== undefined ? { pathname: options.pathname } : {}),
      ...(options.protocol !== undefined ? { protocol: options.protocol } : {}),
    },
  };
};

/** Builds `runtime-base-path` resolution options from router options without leaking undefined keys. */
export const buildBasePathOptions = <TView extends string>(
  options: CreateClientRouterOptions<TView>,
  runtimeGlobal: RouterRuntimeGlobalLike | undefined,
): ResolveBasePathOptions => {
  return {
    ...(options.override !== undefined ? { override: options.override } : {}),
    ...(options.mountPatterns !== undefined ? { mountPatterns: options.mountPatterns } : {}),
    ...(options.defaultBasePath !== undefined ? { defaultBasePath: options.defaultBasePath } : {}),
    ...(options.metaTagName !== undefined ? { metaTagName: options.metaTagName } : {}),
    ...(options.protocol !== undefined ? { protocol: options.protocol } : {}),
    ...(options.pathname !== undefined ? { pathname: options.pathname } : {}),
    ...(runtimeGlobal !== undefined ? { runtimeGlobal } : {}),
  };
};

/** Resolves effective history mode, defaulting packaged protocols to hash routing. */
export const resolveHistoryMode = (
  option: HistoryModeOption | undefined,
  packaged: boolean,
): HistoryMode => {
  if (option === HISTORY_MODE.HASH) return HISTORY_MODE.HASH;
  if (option === HISTORY_MODE.HISTORY) return HISTORY_MODE.HISTORY;
  return packaged ? HISTORY_MODE.HASH : HISTORY_MODE.HISTORY;
};
