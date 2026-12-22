import type { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { createPathMatcher } from '../src';

const request = (pathname: string) => ({ nextUrl: { pathname } }) as NextRequest;

describe('createPathMatcher', () => {
  it('matches exact paths', () => {
    const matches = createPathMatcher('/');
    expect(matches(request('/'))).toBe(true);
    expect(matches(request('/about'))).toBe(false);
  });

  it('matches any of the given patterns', () => {
    const matches = createPathMatcher(['/sign-in(.*)', /^\/user\/\d+$/]);
    expect(matches(request('/sign-in/sso'))).toBe(true);
    expect(matches(request('/user/42'))).toBe(true);
    expect(matches(request('/user/me'))).toBe(false);
  });

  it('matches a path and what is below it with a named parameter', () => {
    const matches = createPathMatcher('/dashboard/:path*');
    expect(matches(request('/dashboard'))).toBe(true);
    expect(matches(request('/dashboard/'))).toBe(true);
    expect(matches(request('/dashboard/a/b'))).toBe(true);
    expect(matches(request('/dashboard-public'))).toBe(false);
  });

  it.each(['g', 'y', 'gy'])('gives the same result on every request with the %s flag', flags => {
    const matches = createPathMatcher(new RegExp('^/admin', flags));
    expect([1, 2, 3].map(() => matches(request('/admin')))).toEqual([true, true, true]);
  });

  it('does not change or depend on the regular expression it receives', () => {
    const pattern = /^\/admin/g;
    const matches = createPathMatcher(pattern);
    pattern.lastIndex = 5;
    expect(matches(request('/admin'))).toBe(true);
    expect(pattern.lastIndex).toBe(5);
  });

  it('matches nothing without patterns', () => {
    expect(createPathMatcher([])(request('/'))).toBe(false);
    expect(createPathMatcher('')(request('/'))).toBe(false);
  });

  it('explains invalid patterns', () => {
    expect(() => createPathMatcher('/a(')).toThrow('Invalid path: /a(');
  });
});
