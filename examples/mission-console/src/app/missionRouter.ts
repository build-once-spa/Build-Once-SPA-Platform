import {
  createClientRouter,
  type ClientRouter,
  type CreateClientRouterOptions,
  type RouteDefinition,
} from '@build-once-spa/client-router';

/** Declarative route views rendered by the Mission Console. */
export type MissionRouteView = 'sky-high-matrix' | 'single-enclave';

/** Ordered hash-mode route table for the mission enclave demo. */
export const MISSION_ROUTES: ReadonlyArray<RouteDefinition<MissionRouteView>> = Object.freeze([
  { path: '/', view: 'sky-high-matrix' },
  { path: '/enclave/:id', view: 'single-enclave' },
  { path: '*', view: 'sky-high-matrix' },
]);

/** Shared router options for the Mission Console (routes/history mode are fixed by the demo URL shape). */
export type MissionRouterOptions = Omit<CreateClientRouterOptions<MissionRouteView>, 'routes' | 'historyMode'>;

/** Creates a hash-mode mission router preserving `/#/enclave/:id` and `/defense/#/enclave/:id` URLs. */
export const createMissionRouter = (options: MissionRouterOptions = {}): ClientRouter<MissionRouteView> => {
  return createClientRouter<MissionRouteView>({
    ...options,
    routes: MISSION_ROUTES,
    historyMode: 'hash',
  });
};

/** Builds the hash-mode enclave href for an enclave identifier and optional base-path options. */
export const buildMissionEnclaveHref = (
  enclaveId: string,
  options: MissionRouterOptions = {},
): string => {
  return createMissionRouter(options).resolveHref(`/enclave/${encodeURIComponent(enclaveId)}`);
};
