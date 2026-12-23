import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  buildPath,
  createPathHandler,
  createPathMatcher,
  createPathRoute,
  type ParamsOf,
  type PathParams,
} from '../src/index.ts';

describe('types of the parameters', () => {
  it('reads them from the path', () => {
    expectTypeOf<ParamsOf<'/users/:id'>>().toEqualTypeOf<{ id: string }>();
    expectTypeOf<ParamsOf<'/:a/x/:b?'>>().toEqualTypeOf<{ a: string; b?: string }>();
    expectTypeOf<ParamsOf<'/:a*'>>().toEqualTypeOf<{ a?: string[] }>();
    expectTypeOf<ParamsOf<'/:a+'>>().toEqualTypeOf<{ a: string[] }>();
    expectTypeOf<ParamsOf<'/:id(\\d{4})/:b(\\))'>>().toEqualTypeOf<{ id: string; b: string }>();
    expectTypeOf<ParamsOf<'/a\\:b/:c'>>().toEqualTypeOf<{ c: string }>();
    expectTypeOf<ParamsOf<'{/:a}?'>>().toEqualTypeOf<PathParams>();
    expectTypeOf<ParamsOf<'/:id([0-9]+)?/:b'>>().toEqualTypeOf<{ id?: string; b: string }>();
    expectTypeOf<ParamsOf<'/:id((?:a|b)+)/:b'>>().toEqualTypeOf<{ id: string; b: string }>();
    expectTypeOf<ParamsOf<'/a(.*)/:b'>>().toEqualTypeOf<{ 0: string; b: string }>();
    expectTypeOf<ParamsOf<'/((?!api|_next/static).*)'>>().toEqualTypeOf<{ 0: string }>();
    expectTypeOf<ParamsOf<'/[user-id]/[...b]'>>().toEqualTypeOf<{
      'user-id': string;
      b: string[];
    }>();
    expectTypeOf<ParamsOf<'/docs/[[...slug]]'>>().toEqualTypeOf<{ slug?: string[] }>();
    expectTypeOf<ParamsOf<'/about'>['id' & keyof ParamsOf<'/about'>]>().toBeNever();
    expectTypeOf<ParamsOf<string>>().toEqualTypeOf<PathParams>();
  });

  it('joins the ones of several patterns', () => {
    expectTypeOf<ParamsOf<readonly ['/a/:id', '/b/:id/:tab', '!/a/:no']>>().toEqualTypeOf<{
      id: string;
      tab?: string;
    }>();
    expectTypeOf<ParamsOf<{ path: ['/a/:id'] }>>().toEqualTypeOf<{ id: string }>();
    expectTypeOf<ParamsOf<['/a/:id', RegExp]>>().toEqualTypeOf<PathParams>();
  });

  it('gives them to match, unless the caller describes them', () => {
    const { match } = createPathMatcher(['/users/:id', '/users/:id/:tab']);
    const params = match('/users/1')!.params;
    expectTypeOf(params).toEqualTypeOf<{ id: string; tab?: string }>();
    expect(params).toEqual({ id: '1' });
    expectTypeOf(match<{ x: string }>('/users/1')!.params).toEqualTypeOf<{ x: string }>();
  });

  it('gives them to the handlers', async () => {
    type Next = { nextUrl: { pathname: string }; extra: number };
    const handle = createPathHandler<Next, unknown[], string>([
      createPathRoute('/a/:id', (source, { params }) => {
        expectTypeOf(source).toEqualTypeOf<Next>();
        expectTypeOf(params).toEqualTypeOf<{ id: string }>();
        return `${params.id} ${source.extra}`;
      }),
      ['/b/:id', (_, { params }) => String(params.id)],
    ]);
    expect(await handle({ nextUrl: { pathname: '/a/1' }, extra: 2 })).toBe('1 2');
    expect(await handle({ nextUrl: { pathname: '/b/1' }, extra: 2 })).toBe('1');
  });
});

describe('buildPath', () => {
  it('writes the parameters', () => {
    expect(buildPath('/about')).toBe('/about');
    expect(buildPath('/users/:id', { id: 42 })).toBe('/users/42');
    expect(buildPath('/users/[user-id]', { 'user-id': 'a b/c' })).toBe('/users/a%20b%2Fc');
    expect(buildPath('/docs/[...slug]', { slug: ['a', 'è'] })).toBe('/docs/a/%C3%A8');
    expect(buildPath('/docs/[[...slug]]')).toBe('/docs');
    expect(buildPath('/:path*')).toBe('/');
    expect(buildPath('/a/:b?', {})).toBe('/a');
  });

  it('adds the locale and the base path', () => {
    const options = { locale: 'it', basePath: '/docs/' };
    expect(buildPath('/a/:b', { b: 1 }, options)).toBe('/docs/it/a/1');
    expect(buildPath('/', {}, options)).toBe('/docs/it');
    expect(buildPath('/', {}, { locale: undefined })).toBe('/');
  });

  it('is the opposite of match', () => {
    const path = '/[team]/files/[...path]';
    const params = { team: 'R&D?', path: ['100%', 'à/b', '#1'] };
    expect(createPathMatcher(path).match(buildPath(path, params))?.params).toEqual(params);
  });

  it('refuses missing and dangerous parameters', () => {
    // @ts-expect-error -- the parameter is missing
    expect(() => buildPath('/users/:id')).toThrow('Expected "id"');
    // @ts-expect-error -- it is not a list
    expect(() => buildPath('/users/:id', { id: ['a'] })).toThrow('not repeat');
    expect(() => buildPath('/users/:id', { id: '' })).toThrow('Expected "id"');
    expect(() => buildPath('/users/:id/edit', { id: '..' })).toThrow('cannot be');
    expect(() => buildPath('/:path*', { path: ['', 'example.com'] })).toThrow('Expected all');
    expect(() => buildPath('/:a(', {} as never)).toThrow('Invalid path');
  });
});

const request = (url: string, headers: Record<string, string> = {}) =>
  new Request(new URL(url, 'https://app.example.com'), { headers });

const withCookie = (cookie: string) => ({
  nextUrl: { pathname: '/' },
  headers: new Headers({ cookie }),
});

describe('conditions', () => {
  it('checks the headers', () => {
    const matches = createPathMatcher({
      path: '/:path*',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    });
    expect(matches(request('/a'))).toBe(true);
    expect(matches('/a')).toBe(true);
    expect(matches(request('/a', { 'Next-Router-Prefetch': '1' }))).toBe(false);
    expect(matches(request('/a', { purpose: 'prefetch' }))).toBe(false);
    expect(matches(request('/a', { purpose: 'prefetch-other' }))).toBe(true);
  });

  it('checks the cookies', () => {
    const has = createPathMatcher({ path: '/', has: [{ type: 'cookie', key: 'session' }] });
    expect(has(withCookie('a=1; session=x=y'))).toBe(true);
    expect(has(withCookie('a=session; mysession=1; session='))).toBe(false);
    const value = createPathMatcher({
      path: '/',
      has: [{ type: 'cookie', key: 'role', value: 'admin|è' }],
    });
    expect(value(withCookie('role=%C3%A8'))).toBe(true);
    expect(value(withCookie('role=administrator'))).toBe(false);
  });

  it('checks the query and the host', () => {
    const matches = createPathMatcher({
      path: '/a',
      has: [
        { type: 'query', key: 'preview', value: '1|true' },
        { type: 'host', value: '(?:.+\\.)?example\\.com' },
      ],
    });
    expect(matches(request('/a?preview=true'))).toBe(true);
    expect(matches('https://example.com/a?preview=1')).toBe(true);
    expect(matches(request('/a?preview=2'))).toBe(false);
    expect(matches(request('/a?preview=1', { host: 'other.com:3000' }))).toBe(false);
    expect(matches('/a?preview=1')).toBe(false);

    const query = createPathMatcher({ path: '/a', has: [{ type: 'query', key: 'b' }] });
    expect(query('/a?c=1&b=2#x')).toBe(true);
    expect(query('/a#x?b=2')).toBe(false);
  });

  it('can exclude', () => {
    const matches = createPathMatcher([
      '/:path*',
      { path: '!/api/:path*', has: [{ type: 'header', key: 'x-key' }] },
    ]);
    expect(matches(request('/api/a'))).toBe(true);
    expect(matches(request('/api/a', { 'x-key': '1' }))).toBe(false);
  });
});
