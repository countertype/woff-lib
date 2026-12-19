// Builds test/browser/index.html: one self-contained page that opens from
// disk and tests the library in whatever browser loads it.
// usage: node test/browser/build.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { rolldown } from 'rolldown'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')
const fixtures = join(root, 'test/fixtures')

// Must match hash() in page.js
function hash(u8) {
  let a = 0x811c9dc5
  let b = 0
  for (let i = 0; i < u8.length; i++) {
    a = Math.imul(a ^ u8[i], 0x01000193)
    b = (Math.imul(b, 31) + u8[i]) | 0
  }
  return u8.length + ':' + (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16)
}

// Swaps the Brotli loader for the pure JS one
const forcePure = {
  name: 'force-pure-brotli',
  resolveId(source, importer) {
    if (source === './brotli' && importer && /woff2[\\/]decode[\\/]decode\.ts$/.test(importer)) {
      return join(here, 'brotli-pure.ts')
    }
    return null
  },
}

async function bundle(input, name, plugins = []) {
  const build = await rolldown({ input: join(root, input), plugins, logLevel: 'silent' })
  const { output } = await build.generate({ format: 'iife', name })
  return output[0].code
}

const lib = await bundle('src/index.ts', 'woffLib')
const libPure = await bundle('src/woff2-decode.ts', 'woffLibPure', [forcePure])

// Expected values come from running the same bundle in Node
vm.runInThisContext(lib)
const node = globalThis.woffLib

// woff2 input -> expected decoded file
const cases = {
  'og.woff2': 'dec-woff2.ttf',
  'enc-ttf.woff2': 'dec-enc-ttf.ttf',
  'enc-otf.woff2': 'dec-enc-otf.otf',
  'enc-var-ttf.woff2': 'dec-enc-var-ttf.ttf',
}

const FIXTURES = {}
const EXPECTED = {}
for (const [input, expected] of Object.entries(cases)) {
  FIXTURES[input] = readFileSync(join(fixtures, input)).toString('base64')
  EXPECTED[input] = hash(readFileSync(join(fixtures, expected)))
}

const sfnt = new Uint8Array(readFileSync(join(fixtures, 'dec-enc-ttf.ttf')))
const woff2 = await node.woff2Encode(sfnt, { quality: 4 })
EXPECTED['woff2Encode:q4'] = hash(woff2)
EXPECTED['woff2Encode:q4:decoded'] = hash(await node.woff2Decode(woff2))
const woff = await node.woffEncode(sfnt)
EXPECTED['woff:roundtrip'] = hash(await node.woffDecode(woff))
EXPECTED.woffFromNode = Buffer.from(woff).toString('base64')

// The Brotli dictionary is HTML-like text. Inside an inline script, "<!--"
// followed by "<script" stops "</script>" from closing it, so neutralize both
function inline(code) {
  const safe = code.replace(/<!--/g, '\\x3C!--').replace(/<\/script/gi, '\\x3C/script')
  if (/<!--|<\/script/i.test(safe)) throw new Error('unsafe sequence left in inline script')
  return safe
}
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version

const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>woff-lib ${version} browser test</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 14px/1.5 system-ui, sans-serif; max-width: 860px; margin: 2rem auto; padding: 0 1rem; }
  h1 { font-size: 1.2rem; margin-bottom: 0.25rem; }
  #summary { font-size: 1.1rem; font-weight: 600; margin: 1rem 0; }
  .pass { color: #1a7f37; }
  .fail { color: #cf222e; }
  @media (prefers-color-scheme: dark) { .pass { color: #3fb950; } .fail { color: #f85149; } }
  table { border-collapse: collapse; width: 100%; }
  td, th { text-align: left; padding: 0.25rem 0.75rem 0.25rem 0; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); vertical-align: top; }
  td:first-child { font-weight: 600; white-space: nowrap; }
  td:not(:first-child) { color: CanvasText; }
  textarea { width: 100%; height: 9rem; margin-top: 0.5rem; font: 12px/1.4 ui-monospace, monospace; box-sizing: border-box; }
  p { margin: 0.25rem 0; }
</style>
<h1>woff-lib ${version} browser test</h1>
<p>Built ${new Date().toISOString().slice(0, 10)}. Tests run on load.</p>
<div id="summary">Running...</div>
<table id="results">
  <thead><tr><th>Result</th><th>Test</th><th>Detail</th></tr></thead>
  <tbody></tbody>
</table>
<p style="margin-top:1.5rem">Report, for copying:</p>
<textarea id="report" readonly></textarea>
<script>
const FIXTURES = ${JSON.stringify(FIXTURES)};
const EXPECTED = ${JSON.stringify(EXPECTED)};
</script>
<script>
${inline(lib)}
</script>
<script>
${inline(libPure)}
</script>
<script>
${inline(readFileSync(join(here, 'page.js'), 'utf8'))}
</script>
</html>
`

const out = join(here, 'index.html')
writeFileSync(out, html)
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`)
