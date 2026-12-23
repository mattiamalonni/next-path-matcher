import type { ParamsOf } from './params.ts';
import { parsePattern } from './pattern.ts';
import type {
  PathMatch,
  PathMatcher,
  PathMatcherOptions,
  PathParams,
  PathPattern,
  PathPatterns,
  PathSource,
} from './types.ts';

/** Removes a prefix made of whole segments: "/docs" from "/docs/a", but not from "/docs-a". */
function removePrefix(path: string, prefix: string): string | undefined {
  if (!path.startsWith(prefix)) return undefined;
  const rest = path.slice(prefix.length);
  if (rest === '') return '/';
  return rest.startsWith('/') ? rest : undefined;
}

/** Returns undefined when the path is outside of the base path. */
function getPath(source: PathSource, basePath: string): string | undefined {
  if (typeof source === 'string') {
    if (/^https?:\/\//i.test(source)) return getPath(new URL(source), basePath);
    return source.replace(/[?#].*$/s, '');
  }
  // Next.js removes the base path and the locale from this one, so it comes before `url`
  if ('nextUrl' in source) return source.nextUrl.pathname;
  const { pathname } = 'pathname' in source ? source : new URL(source.url);
  return basePath ? removePrefix(pathname, basePath) : pathname;
}

const getMethod = (source: PathSource): string | undefined =>
  typeof source === 'object' && 'method' in source ? source.method?.toUpperCase() : undefined;

/**
 * Creates a function that tells whether a request matches at least one of the patterns.
 *
 * Paths use the same syntax as the `matcher` of Next.js, which is the one of path-to-regexp 6:
 * https://github.com/pillarjs/path-to-regexp/tree/6.x
 */
export function createPathMatcher<const Patterns extends PathPatterns>(
  patterns: Patterns,
  { locales = [], basePath = '', sensitive = false }: PathMatcherOptions = {},
): PathMatcher<ParamsOf<Patterns>> {
  const parsed = ([patterns].flat() as PathPattern[])
    .filter(Boolean)
    .flatMap((pattern) => parsePattern(pattern, sensitive));
  const inclusions = parsed.filter(({ isExclusion }) => !isExclusion);
  const exclusions = parsed.filter(({ isExclusion }) => isExclusion);

  const localeNames = new Map(locales.map((locale) => [locale.toLowerCase(), locale]));
  const base = basePath.replace(/\/+$/, '');

  const readPath = (source: PathSource): { path: string; locale?: string } | undefined => {
    const path = getPath(source, base);
    if (path === undefined || localeNames.size === 0) return path === undefined ? path : { path };
    const segment = path.split('/', 2)[1] ?? '';
    const locale = localeNames.get(segment.toLowerCase());
    if (locale === undefined) return { path };
    return { path: removePrefix(path, `/${segment}`)!, locale };
  };

  const find = (source: PathSource) => {
    const target = readPath(source);
    if (!target) return undefined;
    const method = getMethod(source);
    const matches = ({ methods, test, testConditions }: (typeof parsed)[number]) =>
      (!methods || (method !== undefined && methods.has(method))) &&
      test(target.path) &&
      (!testConditions || testConditions(source));

    if (exclusions.some(matches)) return undefined;
    const pattern = inclusions.find(matches);
    // With only exclusions, everything else matches
    if (!pattern && (inclusions.length > 0 || exclusions.length === 0)) return undefined;
    return { target, pattern };
  };

  const match = <Params extends PathParams = ParamsOf<Patterns>>(
    source: PathSource,
  ): PathMatch<Params> | null => {
    const found = find(source);
    if (!found) return null;
    const { target, pattern } = found;
    return { ...target, params: (pattern?.getParams(target.path) ?? {}) as Params };
  };

  return Object.assign((source: PathSource) => find(source) !== undefined, { match });
}
