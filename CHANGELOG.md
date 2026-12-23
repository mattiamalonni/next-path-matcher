# Changelog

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
