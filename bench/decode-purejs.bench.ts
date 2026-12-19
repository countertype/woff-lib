// WOFF2 decode benchmark using pure JS brotli (simulates browser without native Brotli)
import { vi, test } from 'vitest'
import { brotliDecode } from 'brotli-lib/decode'

vi.mock('../src/woff2/decode/brotli', () => ({
  decompress: async (data: Uint8Array) => brotliDecode(data),
}))

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { woff2Decode } from '../src/woff2/decode/decode'

const fixturesPath = join(__dirname, '../test/fixtures')

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`
}

const files = [
  { label: 'TTF', file: 'enc-ttf.woff2' },
  { label: 'CFF/OTF', file: 'enc-otf.woff2' },
  { label: 'Variable TTF', file: 'enc-var-ttf.woff2' },
] as const

const fixtures = files.map((f) => {
  const input = readFileSync(join(fixturesPath, f.file))
  return { label: f.label, input }
})

const outputSizes = await Promise.all(
  fixtures.map(async (f) => (await woff2Decode(f.input)).byteLength)
)

console.log('\n[bench] woff2Decode (pure JS brotli):')
for (let i = 0; i < fixtures.length; i++) {
  const f = fixtures[i]
  console.log(
    `  ${f.label}: ${sizeLabel(f.input.byteLength)} → ${sizeLabel(outputSizes[i])}`
  )
}

test('woff2Decode (pure JS brotli)', async ({ bench }) => {
  await bench.compare(
    ...fixtures.map((f, i) =>
      bench(`${f.label} (${sizeLabel(f.input.byteLength)} → ${sizeLabel(outputSizes[i])})`, async () => {
        await woff2Decode(f.input)
      })
    )
  )
})
