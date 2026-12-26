import { createClient, FunctionsHttpError } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { flowType: 'pkce' } },
)

export const LISTING_COLUMNS =
  'id,type,title,category,city,neighborhood,address,phone,transit_note,cost,eligibility,schedule_text,hours,event_date,event_end,what_to_know,tags,source_type,source_url,second_source_url,last_verified_at,flag_count,created_at'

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
