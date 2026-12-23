# Changelog

## 1.1.0

### Added

- The matcher also accepts any standard `Request`, a `URL` or a path, besides `NextRequest`.

### Changed

- `next` is no longer a peer dependency.

## 1.0.3

### Fixed

- Regular expressions with the `g` or `y` flag matched only every other request.
