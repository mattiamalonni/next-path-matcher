# next-path-matcher

[![npm](https://img.shields.io/npm/v/next-path-matcher)](https://www.npmjs.com/package/next-path-matcher)
[![CI](https://github.com/mattiamalonni/next-path-matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/mattiamalonni/next-path-matcher/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/next-path-matcher)](LICENSE)

A tiny utility to match Next.js request paths using glob patterns or regular expressions. Built for use with Next.js middleware and API routes, leveraging [`path-to-regexp`](https://github.com/pillarjs/path-to-regexp) for flexible pattern matching.

## Features

- Paths with parameters and wildcards, in the syntax of the Next.js `matcher` or of the App Router
- [Exclusions](#supported-patterns), HTTP methods and regular expressions
- [Conditions](#conditions) on headers, cookies, query and host
- [Parameters](#parameters) of the path, with their types
- [Writes paths](#writing-paths) too
- [Locales](#options) at the start of the path
- [Handlers by path](#handlers-by-path), to keep `proxy.ts` tidy
- Works with any standard `Request`, with TypeScript support out of the box

## Installation

```bash
npm install next-path-matcher
```

## Usage

```ts
import { createPathMatcher } from 'next-path-matcher';
import { NextRequest } from 'next/server';

const isPublicRoute = createPathMatcher(['/', '/sign-in(.*)', '/sign-up(.*)']);
const isPrivateRoute = createPathMatcher(['/dashboard(.*)']);

export function middleware(req: NextRequest) {
  if (isPublicRoute(req)) {
    // ...your logic here...
  }

  if (isPrivateRoute(req)) {
    // ...your logic here...
  }
}
```

Since Next.js 16 the file is called `proxy.ts` and the function `proxy`; the matcher works the same way.

### Supported Patterns

- **Paths**: `/users/:id`, `/dashboard/:path*`, `/api/(.*)`
- **App Router paths**: `/users/[id]`, `/docs/[...slug]`, `/docs/[[...slug]]`
- **Regular expressions**: `/^\/user\/[a-zA-Z0-9_-]+$/`
- **Exclusions**: a path that starts with `!`. They win over the other patterns, in any order
- **Methods**: an object with a `path`, or a list of them, and the `methods` that match

```ts
const isPrivateRoute = createPathMatcher(['/dashboard/:path*', '!/dashboard/login']);
const isPublicRoute = createPathMatcher(['!/dashboard/:path*']); // everything else
const isWrite = createPathMatcher({ path: '/api/:path*', methods: ['POST', 'PUT', 'DELETE'] });
```

> [!IMPORTANT]
> `/dashboard(.*)` matches everything that starts with `/dashboard`, including `/dashboard-public`. To match only `/dashboard` and the paths below it, use `/dashboard/:path*`.

Path patterns ignore case and an optional trailing slash. Regular expressions are used as they are.

The syntax is the same as in the `matcher` of Next.js, which uses version 6 of `path-to-regexp`. See its [documentation](https://github.com/pillarjs/path-to-regexp/tree/6.x) for the details.

### Conditions

Add `has` or `missing` to check something else, in the same way as in the `matcher` of Next.js:

```ts
const isGuest = createPathMatcher({
  path: '/dashboard/:path*',
  missing: [{ type: 'cookie', key: 'session' }],
});

const isPreview = createPathMatcher({
  path: '/blog/:slug',
  has: [
    { type: 'query', key: 'preview', value: '1|true' },
    { type: 'host', value: '.+\\.example\\.com' },
  ],
});
```

The types are `header`, `cookie`, `query` and `host`. The `value` is a regular expression for the whole value, and without it any value is accepted.

> [!NOTE]
> Next.js hides some of its own headers, such as `next-router-prefetch`, from the code of `proxy.ts`. Check those in its `config.matcher`.

### Parameters

`match` returns the details of the first pattern that matches, or `null`:

```ts
const userRoute = createPathMatcher('/users/[id]');

userRoute.match(req); // { path: '/users/42', params: { id: '42' } }
```

The types come from the path, so here `params.id` is a `string`. With several patterns, the parameters that only some of them have are optional. Regular expressions return their named groups.

### Writing Paths

`buildPath` does the opposite, and encodes the values:

```ts
import { buildPath } from 'next-path-matcher';

buildPath('/users/[id]', { id: 42 }); // '/users/42'
buildPath('/docs/[...slug]', { slug: ['a', 'b c'] }, { locale: 'it' }); // '/it/docs/a/b%20c'
```

TypeScript finds the missing parameters. At runtime, it throws if one is missing, does not match its pattern or is `..`, which would open another path. The options are `locale` and `basePath`.

### Options

```ts
const isPrivateRoute = createPathMatcher('/dashboard/:path*', { locales: ['en', 'it'] });

isPrivateRoute('/dashboard'); // true
isPrivateRoute('/it/dashboard'); // true
```

| Option      | Default | Description                                                                                                                |
| ----------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `locales`   | `[]`    | Locales that can come before the path. `match` returns the one it finds in `locale`                                        |
| `basePath`  | `''`    | The `basePath` of Next.js, needed only to match a standard `Request` or a `URL`: the path of a `NextRequest` is without it |
| `sensitive` | `false` | Whether paths are case sensitive                                                                                           |

### Handlers by Path

Next.js allows only one `proxy.ts` file. `createPathHandler` splits it by path:

```ts
import { createPathHandler } from 'next-path-matcher';
import { NextResponse, type NextRequest } from 'next/server';

export const proxy = createPathHandler<NextRequest>([
  ['/:path*', (req) => console.log(req.method, req.nextUrl.pathname)],
  [
    ['/dashboard/:path*', '!/dashboard/login'],
    (req) => {
      if (!req.cookies.has('session')) {
        return NextResponse.redirect(new URL('/dashboard/login', req.url));
      }
    },
  ],
  [
    '/blog/:slug',
    (req, { params }) => NextResponse.rewrite(new URL(`/posts/${params.slug}`, req.url)),
  ],
]);
```

The handlers that match run in order, until one returns a response. If none does, the request goes on as usual. The options are the second argument.

Wrap a route with `createPathRoute` to give its handler the types of the parameters:

```ts
export const proxy = createPathHandler<NextRequest>([
  createPathRoute('/old/:slug', (req, { params }) =>
    NextResponse.redirect(new URL(buildPath('/new/:slug', params), req.url)),
  ),
]);
```

### Other Requests

The matcher also accepts any standard `Request`, a `URL` or a path, so you can use it outside of Next.js:

```ts
isPrivateRoute(new Request('https://example.com/dashboard'));
isPrivateRoute(new URL('https://example.com/dashboard'));
isPrivateRoute('/dashboard');
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

[MIT](LICENSE)
