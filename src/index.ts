import { pathToRegexp } from 'path-to-regexp';

/** A path such as "/users/:id" or "/dashboard(.*)", or a regular expression. */
export type PathPattern = string | RegExp;

/** What to read the path from: a `NextRequest`, any standard `Request`, a `URL` or a path. */
export type PathSource = { nextUrl: { pathname: string } } | Request | URL | string;

export type PathMatcher = (source: PathSource) => boolean;

function toRegExp(pattern: PathPattern): RegExp {
  // The copy keeps `lastIndex` separate from the original
  if (pattern instanceof RegExp) return new RegExp(pattern);

  try {
    return pathToRegexp(pattern);
  } catch (error) {
    throw new Error(
      `Invalid path: ${pattern}.\nConsult the documentation of path-to-regexp here: https://github.com/pillarjs/path-to-regexp/tree/6.x\n${(error as Error).message}`,
      { cause: error },
    );
  }
}

function getPathname(source: PathSource): string {
  if (typeof source === 'string') return source.replace(/[?#].*$/s, '');
  // Next.js removes the base path and the locale from this one, so it comes before `url`
  if ('nextUrl' in source) return source.nextUrl.pathname;
  return 'pathname' in source ? source.pathname : new URL(source.url).pathname;
}

/**
 * Creates a function that tells whether a request matches at least one of the patterns.
 *
 * Paths use the same syntax as the `matcher` of Next.js, which is the one of path-to-regexp 6:
 * https://github.com/pillarjs/path-to-regexp/tree/6.x
 */
export function createPathMatcher(patterns: PathPattern | readonly PathPattern[]): PathMatcher {
  const matchers = [patterns].flat().filter(Boolean).map(toRegExp);

  return (source) => {
    const pathname = getPathname(source);
    return matchers.some((matcher) => {
      // With the `g` and `y` flags, `test` would otherwise resume from where the last one stopped
      matcher.lastIndex = 0;
      return matcher.test(pathname);
    });
  };
}

export default createPathMatcher;
