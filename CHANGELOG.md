# Changelog

## 0.2.0 - 2026-12-18

### Changed
- Update brotli-lib to 0.2.0
- Faster cold start in Node: importing no longer probes web streams, zlib is resolved on first use
- Faster first WOFF2 decode: the glyf point loop is optimized on its own
- README sizes and benchmarks refreshed

### Added
- Tests for the pure JS Brotli fallback

## 0.1.1 - 2026-12-15

### Changed
- Update brotli-lib to 0.1.2
- Smaller package: entry points share code through `dist/chunks/` instead of each bundling its own copy, and declaration maps are no longer published (#2)

## 0.1.0 - 2026-11-18

### Changed
- Update brotli-lib to 0.1.1
- Faster WOFF2 decode: glyf is rebuilt in place without per-glyph allocations, and checksums take one pass
- Faster WOFF2 encode: the glyf transform reads glyf bytes directly instead of parsing glyphs into objects
- In Node, the ESM build uses zlib directly instead of falling back to web streams

### Fixed
- Encoder produced corrupt output for fonts averaging more than 100 points per glyph
- Decoder threw when reconstructed glyf was larger than its declared length
- Encoder desynced streams on zero-contour glyphs with a non-empty body
- Encoder dropped non-zero LSBs of empty glyphs when transforming hmtx

## 0.0.3 - 2026-02-11

### Changed
- Update brotli-lib to 0.0.7
- Improve benchmarks

## 0.0.2 - 2026-02-04

### Added
- UMD build (`dist/woff2-decode.umd.js`) for script tag usage

## 0.0.1 - 2026-02-04

Initial release
