import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { createPathHandler, createPathMatcher } from '../src/index.ts';

const request = (path: string, method = 'GET') =>
  new Request(`https://example.com${path}`, { method });
const next = (pathname: string, method = 'GET') => ({ nextUrl: { pathname }, method });

describe('exclusions', () => {
  it('excludes the paths that start with "!", in any order', () => {
    for (const patterns of [
      ['/admin/:path*', '!/admin/login'],
      ['!/admin/login', '/admin/:path*'],
    ]) {
      const matches = createPathMatcher(patterns);
      expect(matches('/admin/users')).toBe(true);
      expect(matches('/admin/login')).toBe(false);
      expect(matches('/other')).toBe(false);
    }
  });

  it('matches everything else with only exclusions', () => {
    const matches = createPathMatcher(['!/login', '!/api/:path*']);
    expect(matches('/anything')).toBe(true);
    expect(matches('/login')).toBe(false);
    expect(matches('/api/users')).toBe(false);
  });

  it('matches nothing without patterns', () => {
    expect(createPathMatcher([])('/')).toBe(false);
  });
});

describe('methods', () => {
  const matches = createPathMatcher([
    { path: ['/api/:path*', /^\/rpc$/], methods: ['post', 'PUT'] },
    { path: '!/api/public', methods: ['POST'] },
    '/open',
  ]);

  it('checks the method', () => {
    expect(matches(request('/api/users', 'POST'))).toBe(true);
    expect(matches(next('/rpc', 'PUT'))).toBe(true);
    expect(matches(request('/api/users'))).toBe(false);
    expect(matches(request('/api/public', 'POST'))).toBe(false);
    expect(matches(request('/api/public', 'PUT'))).toBe(true);
    expect(matches(request('/open', 'DELETE'))).toBe(true);
  });

  it('does not match without a method', () => {
    expect(matches('/api/users')).toBe(false);
    expect(matches('/open')).toBe(true);
  });
});

describe('App Router syntax', () => {
  it.each([
    ['/users/[id]', '/users/42', { id: '42' }],
    ['/users/[id]/edit', '/users/42/edit', { id: '42' }],
    ['/users/[user-id]/[post-id]', '/users/1/2', { 'user-id': '1', 'post-id': '2' }],
    ['/docs/[...slug]', '/docs/a/b', { slug: ['a', 'b'] }],
    ['/docs/[[...slug]]', '/docs/a', { slug: ['a'] }],
    ['/docs/[[...slug]]', '/docs', {}],
  ])('%s matches %s', (pattern, path, params) => {
    expect(createPathMatcher(pattern).match(path)).toEqual({ path, params });
  });

  it.each([
    ['/users/[id]', '/users'],
    ['/users/[id]', '/users/1/2'],
    ['/docs/[...slug]', '/docs'],
  ])('%s does not match %s', (pattern, path) => {
    expect(createPathMatcher(pattern)(path)).toBe(false);
  });

  it('leaves the character classes of path-to-regexp alone', () => {
    const matches = createPathMatcher('/:lang([a-z]{2})/about');
    expect(matches('/it/about')).toBe(true);
    expect(matches('/ita/about')).toBe(false);
  });
});

describe('params', () => {
  it('returns the details of the first match', () => {
    const { match } = createPathMatcher(['/a/:id', '/:section/:id']);
    expect(match('/b/1?x=2')).toEqual({ path: '/b/1', params: { section: 'b', id: '1' } });
    expect(match('/a/1')).toEqual({ path: '/a/1', params: { id: '1' } });
    expect(match('/b')).toBeNull();
  });

  it('decodes the values, unless they are malformed', () => {
    const { match } = createPathMatcher('/:name');
    expect(match('/caff%C3%A8')?.params).toEqual({ name: 'caffè' });
    expect(match('/100%')?.params).toEqual({ name: '100%' });
  });

  it('reads the named groups of regular expressions', () => {
    const { match } = createPathMatcher(/^\/(?<year>\d{4})(?:\/(?<month>\d\d))?$/g);
    expect(match('/2026/11')?.params).toEqual({ year: '2026', month: '11' });
    expect(match('/2026')?.params).toEqual({ year: '2026' });
  });

  it('lets the caller describe them', () => {
    const { match } = createPathMatcher('/users/:id');
    expectTypeOf(match<{ id: string }>('/users/1')!.params.id).toEqualTypeOf<string>();
  });
});

describe('locales and base path', () => {
  const matches = createPathMatcher(['/', '/dashboard/:path*'], { locales: ['it', 'en-US'] });

  it('ignores the locale', () => {
    expect(matches.match('/it/dashboard/a')).toMatchObject({ path: '/dashboard/a', locale: 'it' });
    expect(matches.match('/en-us')).toEqual({ path: '/', params: {}, locale: 'en-US' });
    expect(matches.match('/dashboard')).not.toHaveProperty('locale');
    expect(matches('/items/dashboard')).toBe(false);
    expect(matches('/fr/dashboard')).toBe(false);
  });

  it('removes the base path where Next.js does not', () => {
    const { match } = createPathMatcher('/dashboard', { basePath: '/docs/', locales: ['it'] });
    expect(match(request('/docs/it/dashboard'))).toMatchObject({ locale: 'it' });
    expect(match(new URL('https://example.com/docs/dashboard'))).not.toBeNull();
    expect(match(request('/dashboard'))).toBeNull();
    expect(match(request('/docs-old/dashboard'))).toBeNull();
    expect(match(next('/dashboard'))).not.toBeNull();
    expect(match('/dashboard')).not.toBeNull();
  });

  it('can be case sensitive', () => {
    expect(createPathMatcher('/About')('/about')).toBe(true);
    expect(createPathMatcher('/About', { sensitive: true })('/about')).toBe(false);
  });
});

describe('createPathHandler', () => {
  it('runs the handlers in order, until one returns a response', async () => {
    const log = vi.fn();
    const handle = createPathHandler([
      ['/:path*', ({ url }) => log(url)],
      ['/old/:slug', async (_, { params }) => new Response(`new ${String(params.slug)}`)],
      ['/old/:path*', () => new Response('unreachable')],
    ]);

    const response = await handle(request('/old/a'));
    expect(await response?.text()).toBe('new a');
    expect(await handle(request('/about'))).toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
  });

  it('passes the other arguments, such as the event of Next.js', async () => {
    type Next = ReturnType<typeof next>;
    const handle = createPathHandler<Next, [event: { id: number }], string>(
      [['/a', (source, { locale }, event) => `${source.method} ${locale} ${event.id}`]],
      { locales: ['it'] },
    );
    expect(await handle(next('/it/a'), { id: 7 })).toBe('GET it 7');
  });

  it('passes errors to the caller', async () => {
    const handle = createPathHandler([
      [
        '/a',
        () => {
          throw new Error('failed');
        },
      ],
    ]);
    await expect(handle(request('/a'))).rejects.toThrow('failed');
  });
});
