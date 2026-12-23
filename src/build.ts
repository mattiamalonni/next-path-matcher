import { compile } from 'path-to-regexp';

import type { ParamsToBuild } from './params.ts';
import { toPathToRegexp, wrapPathError } from './pattern.ts';

export type BuildPathOptions = {
  /** A locale to put before the path. */
  locale?: string | undefined;
  /** The `basePath` of Next.js, to put before everything else. */
  basePath?: string;
};

type Args<Path extends string> =
  Partial<ParamsToBuild<Path>> extends ParamsToBuild<Path>
    ? [params?: ParamsToBuild<Path>, options?: BuildPathOptions]
    : [params: ParamsToBuild<Path>, options?: BuildPathOptions];

/**
 * Writes a path from a pattern and its parameters, encoding their values. It is the opposite of
 * `match`, and throws if a parameter is missing or is not valid.
 *
 * @example
 *   buildPath('/users/[id]', { id: 42 }); // '/users/42'
 */
export function buildPath<const Path extends string>(path: Path, ...args: Args<Path>): string {
  const [params = {}, { locale, basePath = '' }] = [args[0], args[1] ?? {}];
  const { source, names } = toPathToRegexp(path);
  const values: Record<string, unknown> = { ...params };
  for (const [alias, name] of names) values[alias] = values[name];

  let write: ReturnType<typeof compile>;
  try {
    write = compile(source, { encode: encodeURIComponent });
  } catch (error) {
    throw wrapPathError(path, error);
  }

  const result = write(values);
  if (result.split('/').some((segment) => segment === '.' || segment === '..')) {
    // Browsers and servers would resolve them, and open another path
    throw new TypeError(`The parameters of ${path} cannot be "." or ".."`);
  }
  const prefix = basePath.replace(/\/+$/, '') + (locale ? `/${locale}` : '');
  return prefix && result === '/' ? prefix : prefix + result || '/';
}
