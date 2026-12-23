import type { PathCondition, PathSource } from './types.ts';

interface Details {
  host: string | undefined;
  query: URLSearchParams;
  headers: { get: (name: string) => string | null } | undefined;
}

function getDetails(source: PathSource): Details {
  if (typeof source === 'string') {
    if (/^https?:\/\//i.test(source)) return getDetails(new URL(source));
    const [, search = ''] = /^[^?#]*\?([^#]*)/.exec(source) ?? [];
    return { host: undefined, query: new URLSearchParams(search), headers: undefined };
  }
  const headers = 'headers' in source ? source.headers : undefined;
  let url: URL | undefined;
  if (source instanceof URL) url = source;
  else if ('url' in source && source.url) url = new URL(source.url);

  return {
    host: headers?.get('host')?.replace(/:\d+$/, '').toLowerCase() ?? url?.hostname,
    query: url?.searchParams ?? new URLSearchParams(),
    headers,
  };
}

function getCookies(header: string | null | undefined, name: string): string[] {
  return (header ?? '').split(';').flatMap((cookie) => {
    const index = cookie.indexOf('=');
    if (index === -1 || cookie.slice(0, index).trim() !== name) return [];
    const value = cookie.slice(index + 1).trim();
    try {
      return [decodeURIComponent(value)];
    } catch {
      return [value];
    }
  });
}

function getValues(condition: PathCondition, { host, query, headers }: Details): string[] {
  if (condition.type === 'host') return host ? [host] : [];
  const { type, key } = condition;
  if (type === 'query') return query.getAll(key);
  if (type === 'cookie') return getCookies(headers?.get('cookie'), key);
  const value = headers?.get(key);
  return value ? [value] : [];
}

export type ConditionTest = (source: PathSource) => boolean;

/** Without a value, any text except an empty one is accepted. */
const toRegExp = ({ value }: PathCondition): RegExp =>
  value === undefined ? /./s : new RegExp(`^(?:${value})$`);

/** Follows the rules of `has` and `missing` in Next.js, where an empty value counts as missing. */
export function createConditionTest(
  has: readonly PathCondition[],
  missing: readonly PathCondition[],
): ConditionTest | undefined {
  if (has.length === 0 && missing.length === 0) return undefined;
  const required = has.map((condition) => ({ condition, regExp: toRegExp(condition) }));
  const forbidden = missing.map((condition) => ({ condition, regExp: toRegExp(condition) }));

  return (source) => {
    const details = getDetails(source);
    const isFound = ({ condition, regExp }: (typeof required)[number], isMissing: boolean) => {
      const values = getValues(condition, details);
      const passes = (value: string) => value !== '' && regExp.test(value);
      // Any of several values can be the one that the page reads, so `missing` finds something only
      // when all of them pass
      return isMissing ? values.length > 0 && values.every(passes) : values.some(passes);
    };
    return (
      required.every((item) => isFound(item, false)) &&
      !forbidden.some((item) => isFound(item, true))
    );
  };
}
