import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** An error whose code and message are safe to show in the app. */
export class PublicError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function serve(handler: (req: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    try {
      if (req.method !== 'POST') throw new PublicError(405, 'method_not_allowed', 'Use POST.')
      return Response.json(await handler(req), { headers: cors })
    } catch (e) {
      const err = e instanceof PublicError
        ? e
        : new PublicError(500, 'internal', 'Something went wrong. Please try again.')
      if (!(e instanceof PublicError)) console.error(e)
      return Response.json({ code: err.code, message: err.message }, { status: err.status, headers: cors })
    }
  })
}

export async function readJson(req: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of req.body ?? []) {
    size += chunk.length
    if (size > maxBytes) throw new PublicError(413, 'too_large', 'That is too large to process.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(await new Blob(chunks as BlobPart[]).text())
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { /* handled below */ }
  throw new PublicError(400, 'bad_request', 'The request was not valid JSON.')
}

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

export async function useQuota(caller: string, perHour: number) {
  const db = admin()
  for (const [key, limit] of [[caller, perHour], ['everyone', 600]] as const) {
    const { data, error } = await db.rpc('consume_ai_quota', { p_caller: key, p_limit: limit })
    if (error) throw error
    if (!data) throw new PublicError(429, 'rate_limited', 'AI is busy right now. Please try again in an hour.')
  }
}
