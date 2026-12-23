import { createPathMatcher } from './matcher.ts';
import type { ParamsOf } from './params.ts';
import type {
  PathMatch,
  PathMatcherOptions,
  PathParams,
  PathPatterns,
  PathSource,
} from './types.ts';

/** Returns nothing to let the next route handle the request. */
export type PathHandler<
  Source extends PathSource,
  Args extends unknown[],
  Result,
  Params extends PathParams = PathParams,
> = (
  request: Source,
  match: PathMatch<Params>,
  ...args: Args
) => Result | undefined | void | Promise<Result | undefined | void>;

export type PathRoute<Source extends PathSource, Args extends unknown[], Result> = readonly [
  patterns: PathPatterns,
  handler: PathHandler<Source, Args, Result>,
];

/**
 * Creates a route for `createPathHandler` whose handler knows the parameters of the path. Without
 * it, each parameter is a `string | string[] | undefined`.
 */
export function createPathRoute<
  const Patterns extends PathPatterns,
  Source extends PathSource = Request,
  Args extends unknown[] = unknown[],
  Result = Response,
>(
  patterns: Patterns,
  handler: PathHandler<Source, Args, Result, ParamsOf<Patterns>>,
): PathRoute<Source, Args, Result> {
  return [patterns, handler as PathHandler<Source, Args, Result>];
}

/**
 * Splits the logic of `proxy.ts` (or `middleware.ts`) by path. It runs the handlers of the routes
 * that match, in order, until one returns a response.
 *
 * @example
 *   export const proxy = createPathHandler<NextRequest>([
 *     ['/dashboard/:path*', (request) => requireUser(request)],
 *     ['/old/:slug', (request, { params }) => redirectTo(buildPath('/new/:slug', params))],
 *   ]);
 */
export function createPathHandler<
  Source extends PathSource = Request,
  Args extends unknown[] = unknown[],
  Result = Response,
>(
  routes: readonly PathRoute<Source, Args, Result>[],
  options?: PathMatcherOptions,
): (request: Source, ...args: Args) => Promise<Result | undefined> {
  const entries = routes.map(([patterns, handler]) => ({
    matcher: createPathMatcher(patterns, options),
    handler,
  }));

  return async (request, ...args) => {
    for (const { matcher, handler } of entries) {
      const match = matcher.match(request);
      if (!match) continue;
      // oxlint-disable-next-line no-await-in-loop -- each handler runs only if the previous ones pass
      const result = await handler(request, match, ...args);
      if (result !== undefined) return result;
    }
    return undefined;
  };
}
