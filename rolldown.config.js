import { defineConfig } from 'rolldown'

const input = {
  index: 'src/index.ts',
  decode: 'src/decode.ts',
  encode: 'src/encode.ts',
  'woff-decode': 'src/woff-decode.ts',
  'woff-encode': 'src/woff-encode.ts',
  'woff2-decode': 'src/woff2-decode.ts',
  'woff2-encode': 'src/woff2-encode.ts',
}

export default defineConfig([
  // Build entry points together so each format shares its implementation chunks.
  {
    input,
    output: [
      {
        dir: 'dist',
        format: 'esm',
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
      {
        dir: 'dist',
        format: 'cjs',
        entryFileNames: '[name].cjs',
        chunkFileNames: 'chunks/[name]-[hash].cjs',
      },
    ],
    external: ['brotli-lib', 'brotli-lib/decode', 'brotli-lib/encode'],
  },
  // Standalone WOFF2 decoder for script tags, including brotli-lib.
  {
    input: 'src/woff2-decode.ts',
    output: [
      { file: 'dist/woff2-decode.umd.js', format: 'iife', name: 'woffLib' },
    ],
  },
])
