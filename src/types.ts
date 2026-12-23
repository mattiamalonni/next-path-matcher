/**
 * Checks something other than the path, as `has` and `missing` do in Next.js. The `value` is a
 * regular expression for the whole value. Without it, any value is accepted.
 */
export type PathCondition =
  | { type: 'header' | 'cookie' | 'query'; key: string; value?: string }
  | { type: 'host'; value: string };

export type PathRule = {
  path: string | RegExp | readonly (string | RegExp)[];
  /** The methods that match, in any case. All of them do by default. */
  methods?: readonly string[];
  /** Conditions that must all be true. */
  has?: readonly PathCondition[];
  /** Conditions that must all be false. */
  missing?: readonly PathCondition[];
};

/**
 * One of these, where a path that starts with "!" excludes what it matches:
 * - a path such as "/users/:id", "/dashboard/:path*" or "/users/[id]"
 * - a regular expression
 * - an object, to also check the method, the headers, the cookies, the query or the host
 */
export type PathPattern = string | RegExp | PathRule;

export type PathPatterns = PathPattern | readonly PathPattern[];

/** What to read the path from: a `NextRequest`, any standard `Request`, a `URL` or a path. */
export type PathSource =
  | {
      nextUrl: { pathname: string };
      method?: string;
      url?: string;
      headers?: { get: (name: string) => string | null };
    }
  | Request
  | URL
  | string;

export type PathMatcherOptions = {
  /** Locales that can come before the path, so that "/it/dashboard" matches "/dashboard". */
  locales?: readonly string[];
  /**
   * The `basePath` of Next.js. It is needed only to match a standard `Request` or a `URL`, because
   * the path of a `NextRequest` does not include it.
   */
  basePath?: string;
  /** Whether paths are case sensitive. They are not by default, as in Next.js. */
  sensitive?: boolean;
};

export type PathParams = Record<string, string | string[] | undefined>;

export type PathMatch<Params extends PathParams = PathParams> = {
  /** The path that matched, without the base path and the locale. */
  path: string;
  /** The values of the parameters: "/users/:id" gives `{ id: '42' }`. */
  params: Params;
  /** The locale at the start of the path, when it is one of the `locales`. */
  locale?: string;
};

export type PathMatcher<DefaultParams extends PathParams = PathParams> = {
  /** Tells whether at least one of the patterns matches. */
  (source: PathSource): boolean;
  /** Returns the details of the first pattern that matches, or null. */
  match: <Params extends PathParams = DefaultParams>(
    source: PathSource,
  ) => PathMatch<Params> | null;
};
