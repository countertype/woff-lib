// Runs in the page. FIXTURES, EXPECTED, woffLib and woffLibPure are defined
// by the scripts build.mjs places before this one
/* global FIXTURES, EXPECTED, woffLib, woffLibPure */

function fromBase64(s) {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// Must match hash() in build.mjs
function hash(u8) {
  let a = 0x811c9dc5
  let b = 0
  for (let i = 0; i < u8.length; i++) {
    a = Math.imul(a ^ u8[i], 0x01000193)
    b = (Math.imul(b, 31) + u8[i]) | 0
  }
  return u8.length + ':' + (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16)
}

function nativeBrotli() {
  try {
    new DecompressionStream('brotli')
    return true
  } catch {
    return false
  }
}

const rows = []
const tbody = document.querySelector('#results tbody')

function report(name, ok, detail) {
  rows.push({ name, ok, detail })
  const tr = document.createElement('tr')
  tr.className = ok ? 'pass' : 'fail'
  for (const text of [ok ? 'PASS' : 'FAIL', name, detail || '']) {
    const td = document.createElement('td')
    td.textContent = text
    tr.appendChild(td)
  }
  tbody.appendChild(tr)
}

async function check(name, fn) {
  try {
    const detail = await fn()
    report(name, true, detail)
  } catch (e) {
    report(name, false, String((e && e.message) || e))
  }
}

function expectHash(bytes, key) {
  const got = hash(bytes)
  if (got !== EXPECTED[key]) throw new Error(`hash ${got}, expected ${EXPECTED[key]}`)
}

async function time(fn) {
  const t = performance.now()
  await fn()
  return performance.now() - t
}

async function warm(fn, n) {
  const ts = []
  for (let i = 0; i < n; i++) ts.push(await time(fn))
  ts.sort((x, y) => x - y)
  return ts[ts.length >> 1]
}

async function run() {
  const files = {}
  for (const k in FIXTURES) files[k] = fromBase64(FIXTURES[k])
  const names = Object.keys(files)
  const ms = (x) => x.toFixed(2) + ' ms'

  const info = {
    userAgent: navigator.userAgent,
    nativeBrotli: nativeBrotli(),
  }

  // First call on a fresh page, before anything else has run
  const ttf = 'enc-ttf.woff2'
  let first = 0
  await check(`woff2Decode first call, ${ttf}`, async () => {
    let out
    first = await time(async () => (out = await woffLib.woff2Decode(files[ttf])))
    expectHash(out, ttf)
    return ms(first)
  })

  for (const name of names) {
    await check(`woff2Decode ${name}`, async () => {
      expectHash(await woffLib.woff2Decode(files[name]), name)
    })
  }

  for (const name of names) {
    await check(`woff2Decode ${name}, pure JS forced`, async () => {
      expectHash(await woffLibPure.woff2Decode(files[name]), name)
    })
  }

  await check('woff2Decode accepts an ArrayBuffer', async () => {
    const copy = files[ttf].slice().buffer
    expectHash(await woffLib.woff2Decode(copy), ttf)
  })

  await check('woff2Decode on a view with an offset', async () => {
    const big = new Uint8Array(files[ttf].length + 13)
    big.set(files[ttf], 13)
    expectHash(await woffLib.woff2Decode(big.subarray(13)), ttf)
  })

  await check('two decodes at once', async () => {
    const [a, b] = await Promise.all([
      woffLib.woff2Decode(files[ttf]),
      woffLib.woff2Decode(files['enc-otf.woff2']),
    ])
    expectHash(a, ttf)
    expectHash(b, 'enc-otf.woff2')
  })

  const sfnt = await woffLibPure.woff2Decode(files[ttf])

  await check('woff2Encode quality 4 matches Node output', async () => {
    const enc = await woffLib.woff2Encode(sfnt, { quality: 4 })
    expectHash(enc, 'woff2Encode:q4')
    expectHash(await woffLib.woff2Decode(enc), 'woff2Encode:q4:decoded')
    return enc.length + ' bytes'
  })

  await check('woffEncode then woffDecode', async () => {
    const enc = await woffLib.woffEncode(sfnt)
    expectHash(await woffLib.woffDecode(enc), 'woff:roundtrip')
    return enc.length + ' bytes'
  })

  await check('woffDecode of a Node-encoded WOFF', async () => {
    expectHash(await woffLib.woffDecode(fromBase64(EXPECTED.woffFromNode)), 'woff:roundtrip')
  })

  const timings = { first }
  timings.warm = await warm(() => woffLib.woff2Decode(files[ttf]), 30)
  timings.warmPure = await warm(() => woffLibPure.woff2Decode(files[ttf]), 30)

  const failed = rows.filter((r) => !r.ok).length
  const summary = document.querySelector('#summary')
  summary.textContent = failed ? `${failed} of ${rows.length} failed` : `All ${rows.length} passed`
  summary.className = failed ? 'fail' : 'pass'

  const text = [
    summary.textContent,
    `Browser: ${info.userAgent}`,
    `Native Brotli in DecompressionStream: ${info.nativeBrotli ? 'yes' : 'no, pure JS fallback in use'}`,
    `woff2Decode ${ttf}: first ${ms(timings.first)}, warm ${ms(timings.warm)}, warm pure JS ${ms(timings.warmPure)}`,
    ...rows.filter((r) => !r.ok).map((r) => `FAIL ${r.name}: ${r.detail}`),
  ].join('\n')
  document.querySelector('#report').value = text
}

run().catch((e) => {
  const summary = document.querySelector('#summary')
  summary.textContent = 'Test page crashed: ' + e
  summary.className = 'fail'
})
