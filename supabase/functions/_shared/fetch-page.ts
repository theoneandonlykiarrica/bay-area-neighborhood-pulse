import { PublicError } from './http.ts'

const MAX_BYTES = 1_500_000
const unreadable = () =>
  new PublicError(422, 'page_unreadable', "We couldn't read that page. Paste its text or upload a photo instead.")

export function isPrivateIp(ip: string) {
  if (ip.includes(':')) return !/^[23]/.test(ip)
  const [a, b, c] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) || (a === 198 && (b === 18 || b === 19))
}

async function assertPublic(url: URL) {
  const host = url.hostname
  const isIpLiteral = host.startsWith('[') || /^[\d.]+$/.test(host)
  if (!/^https?:$/.test(url.protocol) || url.port || url.username || isIpLiteral || !host.includes('.')) {
    throw unreadable()
  }
  const lookups = await Promise.allSettled([Deno.resolveDns(host, 'A'), Deno.resolveDns(host, 'AAAA')])
  const ips = lookups.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
  if (!ips.length || ips.some(isPrivateIp)) throw unreadable()
}

async function readCapped(res: Response) {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of res.body ?? []) {
    chunks.push(chunk)
    size += chunk.length
    if (size > MAX_BYTES) break
  }
  return await new Blob(chunks as BlobPart[]).text()
}

export function htmlToText(html: string) {
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)]
    .filter(([tag]) => /(?:title|description|start_time|end_time)["']/i.test(tag))
    .map(([tag]) => tag.match(/content=(["'])([\s\S]*?)\1/i)?.[2])
  const jsonLd = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].slice(0, 4000))
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const text = html
    .replace(/<(script|style|noscript|svg|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
  return [title, ...meta, ...jsonLd, text]
    .filter(Boolean)
    .join('\n')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&rsquo;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .slice(0, 16_000)
}

export async function fetchPageText(start: string) {
  let url = new URL(start)
  try {
    for (let hop = 0; hop < 4; hop++) {
      await assertPublic(url)
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': 'NeighborhoodPulse/1.0', Accept: 'text/html,text/plain' },
        signal: AbortSignal.timeout(10_000),
      })
      const next = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && next) {
        await res.body?.cancel()
        url = new URL(next, url)
        continue
      }
      if (!res.ok || !/text\/|html/.test(res.headers.get('content-type') ?? '')) throw unreadable()
      const text = htmlToText(await readCapped(res))
      if (text.trim().length < 40) throw unreadable()
      return text
    }
  } catch (e) {
    if (!(e instanceof PublicError)) console.error('Page fetch failed', e)
  }
  throw unreadable()
}
