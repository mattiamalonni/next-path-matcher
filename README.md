# next-path-matcher

[![npm](https://img.shields.io/npm/v/next-path-matcher)](https://www.npmjs.com/package/next-path-matcher)
[![CI](https://github.com/mattiamalonni/next-path-matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/mattiamalonni/next-path-matcher/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/next-path-matcher)](LICENSE)

A tiny utility to match Next.js request paths using glob patterns or regular expressions. Built for use with Next.js middleware and API routes, leveraging [`path-to-regexp`](https://github.com/pillarjs/path-to-regexp) for flexible pattern matching.

## Features

- Match Next.js request paths using glob-like patterns or RegExp
- Supports wildcards and parameterized routes
- TypeScript support out of the box
- Simple API for use in middleware or custom logic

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

- **Path patterns**: `/api/(.*)`, `/dashboard(.*)`, `/dashboard/:path*`
- **Regular expressions**: `/^\/user\/[a-zA-Z0-9_-]+$/`

> [!IMPORTANT]
> `/dashboard(.*)` matches everything that starts with `/dashboard`, including `/dashboard-public`. To match only `/dashboard` and the paths below it, use `/dashboard/:path*`.

Path patterns ignore case and an optional trailing slash. Regular expressions are used as they are.

The syntax is the same as in the `matcher` of Next.js, which uses version 6 of `path-to-regexp`. See its [documentation](https://github.com/pillarjs/path-to-regexp/tree/6.x) for the details.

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
