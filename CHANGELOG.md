# Changelog

## 1.3.0

### Added

- The parameters have the types of the path: `/users/:id` gives `{ id: string }` and `/docs/[[...slug]]` gives `{ slug?: string[] }`. This needs TypeScript 5.0 or later.
- `createPathRoute`, which gives the same types to the handlers of `createPathHandler`.
- `buildPath`, which writes a path from its parameters, with the locale and the base path.
- `has` and `missing` conditions on headers, cookies, query and host, as in the `matcher` of Next.js.
- The matcher also accepts a whole URL as a text.

## 1.2.0

### Added

- `createPathHandler`, to split the logic of `proxy.ts` or `middleware.ts` by path.
- `match` method, which returns the parameters of the path.
- Paths that start with `!`, to exclude what they match.
- Patterns with `methods`, to match only some HTTP methods.
- The syntax of the App Router: `[id]`, `[...slug]` and `[[...slug]]`.
- `locales`, `basePath` and `sensitive` options.

## 1.1.0

### Added

- The matcher also accepts any standard `Request`, a `URL` or a path, besides `NextRequest`.

### Changed

- `next` is no longer a peer dependency.

## 1.0.3

### Fixed

- Regular expressions with the `g` or `y` flag matched only every other request.
