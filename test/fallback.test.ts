// WOFF2 decode with no native Brotli, as in Chrome
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect, vi } from 'vitest'

vi.mock('../src/shared/node-zlib', () => ({ loadNodeZlib: () => null }))

import { woff2Decode } from '../src/woff2/decode/decode'

const fixturesPath = join(__dirname, 'fixtures')

describe('decode - pure JS brotli fallback', () => {
  for (const [input, expected] of [
    ['og.woff2', 'dec-woff2.ttf'],
    ['enc-ttf.woff2', 'dec-enc-ttf.ttf'],
    ['enc-otf.woff2', 'dec-enc-otf.otf'],
    ['enc-var-ttf.woff2', 'dec-enc-var-ttf.ttf'],
  ]) {
    it(`decodes ${input}`, async () => {
      const result = await woff2Decode(readFileSync(join(fixturesPath, input)))
      expect(Buffer.from(result).equals(readFileSync(join(fixturesPath, expected)))).toBe(true)
    })
  }

  it('handles concurrent first decodes', async () => {
    const input = readFileSync(join(fixturesPath, 'enc-ttf.woff2'))
    const [a, b] = await Promise.all([woff2Decode(input), woff2Decode(input)])
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true)
  })
})
