import type {
  CliCommandEvent,
  CliDependencies,
  CliMiddleware,
  CliMiddlewareNext,
} from '../types/dependencies.ts';

export const injectDependencies = (
  getDependencies: (event: CliCommandEvent) => Promise<CliDependencies>,
): CliMiddleware => {
  if (typeof getDependencies !== 'function') {
    throw new TypeError(
      'injectDependencies: getDependencies must be a function',
    );
  }

  return async (
    event: CliCommandEvent,
    next: CliMiddlewareNext,
  ) => {
    const dependencies = await getDependencies(event);

    return next({
      ...event,
      dependencies,
    });
  };
};
