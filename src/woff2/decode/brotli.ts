// Brotli decompression
// Tries Node zlib, then browser DecompressionStream, then pure JS

import { brotliDecode } from 'brotli-lib/decode'
import { loadNodeZlib } from '../../shared/node-zlib'

type DecompressFn = (buf: Uint8Array) => Uint8Array | Promise<Uint8Array>

const isNode = typeof process !== 'undefined' && !!process.versions?.node

// Native zlib Brotli (Node 11.7+)
function tryLoadNative(): DecompressFn | null {
  const zlib = loadNodeZlib()
  if (zlib && typeof zlib.brotliDecompressSync === 'function') {
    return (buf: Uint8Array) => {
      const result = zlib.brotliDecompressSync(buf)
      return new Uint8Array(result.buffer, result.byteOffset, result.byteLength)
    }
  }
  return null
}

// Browser DecompressionStream with Brotli support (Firefox 147+, Safari 18.4+)
function tryLoadBrowserBrotli(): DecompressFn | null {
  try {
    if (typeof DecompressionStream !== 'undefined') {
      // Throws if 'brotli' format not supported (Chrome currently lacks it)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new DecompressionStream('brotli' as any)
      return async (buf: Uint8Array): Promise<Uint8Array> => {
        const blob = new Blob([buf as Uint8Array<ArrayBuffer>])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const decompressed = blob.stream().pipeThrough(new DecompressionStream('brotli' as any))
        return new Uint8Array(await new Response(decompressed).arrayBuffer())
      }
    }
  } catch {
    // DecompressionStream doesn't support 'brotli' (Chrome) or not available
  }
  return null
}

// Resolved on first use. Node never touches DecompressionStream, which would
// load its web streams implementation
let impl: DecompressFn | null = null

export async function decompress(data: Uint8Array): Promise<Uint8Array> {
  if (!impl) {
    impl = (isNode ? tryLoadNative() : tryLoadBrowserBrotli()) ?? brotliDecode
  }
  return impl(data)
}
