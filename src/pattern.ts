import { pathToRegexp, regexpToFunction, type Key } from 'path-to-regexp';

import type { PathParams, PathPattern } from './types.ts';

export interface Pattern {
  isExclusion: boolean;
  /** In uppercase. Undefined when every method matches. */
  methods: ReadonlySet<string> | undefined;
  test: (path: string) => boolean;
  getParams: (path: string) => PathParams;
}

/** The dynamic segments of the App Router: [id], [...path] and [[...path]]. */
const DYNAMIC_SEGMENT = /\/(?:\[\[\.\.\.([\w-]+)\]\]|\[\.\.\.([\w-]+)\]|\[([\w-]+)\])(?=\/|$)/g;

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseRegExp(regExp: RegExp): Pick<Pattern, 'test' | 'getParams'> {
  // The copy keeps `lastIndex` separate from the original
  const copy = new RegExp(regExp);
  const exec = (path: string) => {
    // With the `g` and `y` flags, it would otherwise resume from where the last one stopped
    copy.lastIndex = 0;
    return copy.exec(path);
  };

  return {
    test: (path) => exec(path) !== null,
    getParams: (path) => {
      const params: PathParams = {};
      for (const [name, value] of Object.entries(exec(path)?.groups ?? {})) {
        if (value !== undefined) params[name] = decode(value);
      }
      return params;
    },
  };
}

function parsePath(path: string, sensitive: boolean): Pick<Pattern, 'test' | 'getParams'> {
  // path-to-regexp does not allow dashes in names, so replace them and restore them afterwards
  const names = new Map<string, string>();
  const toParam = (name: string, modifier: string) => {
    if (!name.includes('-')) return `/:${name}${modifier}`;
    const alias = `${name.replaceAll('-', '_')}__${names.size}`;
    names.set(alias, name);
    return `/:${alias}${modifier}`;
  };
  const source = path.replace(
    DYNAMIC_SEGMENT,
    (_, optionalCatchAll?: string, catchAll?: string, single?: string) => {
      if (optionalCatchAll) return toParam(optionalCatchAll, '*');
      return catchAll ? toParam(catchAll, '+') : toParam(single!, '');
    },
  );

  try {
    const keys: Key[] = [];
    const regExp = pathToRegexp(source, keys, { sensitive });
    for (const key of keys) key.name = names.get(String(key.name)) ?? key.name;
    const match = regexpToFunction<PathParams>(regExp, keys, { decode });

    return {
      test: (value) => regExp.test(value),
      getParams: (value) => {
        const result = match(value);
        return result ? { ...result.params } : {};
      },
    };
  } catch (error) {
    throw new Error(
      `Invalid path: ${path}.\nConsult the documentation of path-to-regexp here: https://github.com/pillarjs/path-to-regexp/tree/6.x\n${(error as Error).message}`,
      { cause: error },
    );
  }
}

export function parsePattern(pattern: PathPattern, sensitive: boolean): Pattern[] {
  if (typeof pattern === 'object' && 'path' in pattern) {
    const methods =
      pattern.methods && new Set(pattern.methods.map((method) => method.toUpperCase()));
    return [pattern.path].flat().map((path) => {
      const [parsed] = parsePattern(path, sensitive);
      return Object.assign(parsed!, { methods });
    });
  }
  if (pattern instanceof RegExp) {
    return [{ isExclusion: false, methods: undefined, ...parseRegExp(pattern) }];
  }
  const isExclusion = pattern.startsWith('!');
  const path = isExclusion ? pattern.slice(1) : pattern;
  return [{ isExclusion, methods: undefined, ...parsePath(path, sensitive) }];
}
