// Stands in for src/woff2/decode/brotli.ts to force the pure JS path
import { brotliDecode } from 'brotli-lib/decode'

export async function decompress(data: Uint8Array): Promise<Uint8Array> {
  return brotliDecode(data)
}
