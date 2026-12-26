import { PublicError } from './http.ts'

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }

/** LLM_* secrets pick any OpenAI-compatible provider. OPEN_ROUTER_API_KEY alone is enough for OpenRouter. */
function provider() {
  const model = Deno.env.get('LLM_MODEL')
  const openRouter = Deno.env.get('OPEN_ROUTER_API_KEY')
  if (openRouter) {
    return {
      key: openRouter,
      model: model || 'qwen/qwen4-35b-a3b',
      base: 'https://openrouter.ai/api/v1',
      // Fast hosts that honor the JSON schema and don't keep or train on what people type.
      // OpenRouter sets aside credit for the longest answer allowed, so a limit lets more searches run at once.
      options: { max_tokens: 4000, reasoning: { effort: 'low' }, provider: { sort: 'throughput', require_parameters: true, data_collection: 'deny' } },
    }
  }
  return { key: Deno.env.get('LLM_API_KEY'), model, base: Deno.env.get('LLM_BASE_URL') || 'https://api.openai.com/v1' }
}

/** Calls any OpenAI-compatible chat API and returns JSON matching the schema. */
export async function askForJson<T>(name: string, schema: object, system: string, user: string | Part[]): Promise<T> {
  const { key, model, base, options } = provider()
  if (!key || !model) {
    console.error('Missing AI secrets:', [!key && 'key', !model && 'model'].filter(Boolean).join(', '))
    throw new PublicError(503, 'ai_unavailable', 'AI is not set up yet.')
  }

  let res: Response
  try {
    res = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...options,
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
      }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch (e) {
    console.error('LLM request failed', e)
    throw new PublicError(503, 'ai_unavailable', 'AI did not respond. Please try again.')
  }
  if (!res.ok) {
    console.error('LLM error', res.status, (await res.text()).slice(0, 500))
    throw new PublicError(503, 'ai_unavailable', 'AI is unavailable right now. Please try again.')
  }
  const content = (await res.json()).choices?.[0]?.message?.content
  try {
    return JSON.parse(String(content).replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    console.error('LLM returned non-JSON', String(content).slice(0, 300))
    throw new PublicError(503, 'ai_unavailable', 'AI gave an unreadable answer. Please try again.')
  }
}

export const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] })

export function strictObject(properties: Record<string, object>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
