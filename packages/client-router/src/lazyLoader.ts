/** Cached dynamic module loader with in-flight deduplication and retry-safe error recovery. */
export interface LazyModuleLoader<TKey extends string, TValue> {
  load(key: TKey): Promise<TValue>;
  preload(key: TKey): void;
  isLoaded(key: TKey): boolean;
  getLoadedKeys(): readonly TKey[];
  reset(): void;
}

/** Optional hooks configuring background preload error handling for `createLazyLoader`. */
export interface CreateLazyLoaderOptions<TKey extends string> {
  readonly onPreloadError?: (key: TKey, err: unknown) => void;
}

/**
 * Creates a cache-backed dynamic module loader keyed by route, view, or feature ID.
 * Deduplicates concurrent `load(key)` calls and clears failed attempts so callers can retry.
 */
export const createLazyLoader = <TKey extends string, TValue>(
  loaders: Readonly<Record<TKey, () => Promise<TValue>>>,
  options: CreateLazyLoaderOptions<TKey> = {},
): LazyModuleLoader<TKey, TValue> => {
  const resolved = new Map<TKey, TValue>();
  const pending = new Map<TKey, Promise<TValue>>();

  const load = (key: TKey): Promise<TValue> => {
    if (!Object.hasOwn(loaders, key)) {
      return Promise.reject(new Error(`Unknown lazy loader key "${String(key)}".`));
    }

    const cached = resolved.get(key);
    if (cached !== undefined) return Promise.resolve(cached);

    const active = pending.get(key);
    if (active) return active;

    const loader = loaders[key];
    const promise = Promise.resolve()
      .then(() => loader())
      .then((value) => {
        resolved.set(key, value);
        pending.delete(key);
        return value;
      })
      .catch((err: unknown) => {
        pending.delete(key);
        throw err;
      });

    pending.set(key, promise);
    return promise;
  };

  const preload = (key: TKey): void => {
    void load(key).catch((err: unknown) => {
      options.onPreloadError?.(key, err);
    });
  };

  return {
    load,
    preload,
    isLoaded: (key) => resolved.has(key),
    getLoadedKeys: () => [...resolved.keys()],
    reset: () => {
      resolved.clear();
      pending.clear();
    },
  };
};
