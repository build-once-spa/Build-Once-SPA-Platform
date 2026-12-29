import type { GlobalRuntimeLike, ResolveBasePathOptions } from '../types.ts';

export const mockFactory = <T extends object>(defaults: T) => {
  return (overrides: Partial<T> = {}): T => ({
    ...defaults,
    ...overrides,
  });
};

export const mockRuntimeGlobal = (
  args: Partial<GlobalRuntimeLike> = {},
): GlobalRuntimeLike =>
  mockFactory<GlobalRuntimeLike>({
    location: {
      pathname: '/',
      protocol: 'https:',
    },
    ...args,
  })(args);

export const mockResolveBasePathOptions = (
  args: Partial<ResolveBasePathOptions> = {},
): ResolveBasePathOptions =>
  mockFactory<ResolveBasePathOptions>({
    pathname: '/',
    protocol: 'https:',
    runtimeGlobal: mockRuntimeGlobal(args.runtimeGlobal),
    ...args,
  })(args);
