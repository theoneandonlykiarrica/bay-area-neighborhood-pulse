import { createClient, FunctionsHttpError } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { flowType: 'pkce' } },
)

export const LISTING_COLUMNS =
  'id,type,title,category,city,neighborhood,address,phone,transit_note,cost,eligibility,schedule_text,hours,event_date,event_end,what_to_know,tags,source_type,source_url,second_source_url,last_verified_at,flag_count,created_at'

/** Google sign-in leaves the page, so the draft and place are kept in this tab until the person returns. */
export const tabStore = {
  get<T>(key: string): T | null {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  },
  set(key: string, value: unknown) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage is blocked or full, so nothing is kept.
    }
  },
  clear() {
    try {
      sessionStorage.clear()
    } catch {
      // Storage is blocked, so there is nothing to clear.
    }
  },
  take<T>(key: string): T | null {
    const value = tabStore.get<T>(key)
    if (value !== null) sessionStorage.removeItem(key)
    return value
  },
}

let google: Promise<boolean> | undefined
/** Whether Google sign-in is switched on in the Supabase project. */
export const googleEnabled = () =>
  (google ??= fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  })
    .then((res) => res.json())
    .then((settings) => settings.external?.google === true)
    .catch(() => {
      google = undefined
      return false
    }))

/** Calls an Edge Function, turning its error body into a readable message. */
export async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (!error) return data as T
  if (error instanceof FunctionsHttpError) {
    const detail = await (error.context as Response).json().catch(() => null)
    if (detail?.message) throw new Error(detail.message)
  }
  throw new Error("We couldn't reach the server. Check your connection and try again.")
}
