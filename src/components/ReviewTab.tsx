import { useCallback, useEffect, useState } from 'react'
import type { Listing } from '../../supabase/functions/_shared/domain.ts'
import { eventWhen, fullAddress, scheduleLines, since } from '../lib/format.ts'
import { supabase } from '../lib/supabase.ts'

type Reported = { id: string; username: string; body: string; created_at: string; listing_title: string; reports: number }

/** Owner only. The database refuses these calls from anyone else. */
export function ReviewTab({ onApproved }: { onApproved: () => void }) {
  const [pending, setPending] = useState<Listing[] | null>(null)
  const [reported, setReported] = useState<Reported[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [listings, comments] = await Promise.all([supabase.rpc('pending_listings'), supabase.rpc('reported_comments')])
    if (listings.error || comments.error) return setError("We couldn't load the review list. Please try again.")
    setPending(listings.data as Listing[])
    setReported(comments.data as Reported[])
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  async function run(action: PromiseLike<{ error: { code: string; message: string } | null }>) {
    setBusy(true)
    setError('')
    const { error } = await action
    if (error) setError(error.code === 'P0001' ? error.message : "That didn't go through. Please try again.")
    await load()
    setBusy(false)
    return !error
  }
  const review = async (l: Listing, approve: boolean) => {
    if (!approve && !window.confirm(`Reject "${l.title}"? It won't be published.`)) return
    if ((await run(supabase.rpc('review_listing', { p_listing: l.id, p_approve: approve }))) && approve) onApproved()
  }

  return (
    <main className="page">
      <h1>Review</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {pending && !pending.length && !reported.length && <p className="hint">Nothing is waiting for you.</p>}
      {!!pending?.length && <h2>New listings ({pending.length})</h2>}
      {pending?.map((l) => (
        <article className="card" key={l.id}>
          <small>{l.type === 'event' ? 'Event' : 'Resource'} · {l.category} · {l.source_type === 'scraped' ? 'found by AI web lookup' : 'sent'} {since(l.created_at)}</small>
          <h3>{l.title}</h3>
          <dl>
            <dt>When</dt>
            <dd className="lines">{l.type === 'event' && <>{eventWhen(l)}<br /></>}{scheduleLines(l.schedule_text)}</dd>
            <dt>Where</dt>
            <dd>{fullAddress(l)} ({l.neighborhood}){l.transit_note && <small>{l.transit_note}</small>}</dd>
            {l.phone && <><dt>Phone</dt><dd>{l.phone}</dd></>}
            <dt>Cost and who can come</dt>
            <dd>{l.cost}. {l.eligibility}</dd>
            <dt>What to know</dt>
            <dd><ul>{l.what_to_know.map((w, i) => <li key={i}>{w}</li>)}</ul></dd>
            {l.tags.length > 0 && <><dt>Tags</dt><dd>{l.tags.join(', ')}</dd></>}
            <dt>Link</dt>
            <dd>{l.source_url ? <a className="long" href={l.source_url} target="_blank" rel="noreferrer">{l.source_url}</a> : 'None given'}</dd>
            {l.second_source_url && <><dt>Second source</dt><dd><a className="long" href={l.second_source_url} target="_blank" rel="noreferrer">{l.second_source_url}</a></dd></>}
          </dl>
          <div className="actions">
            <button type="button" className="button outline" disabled={busy} onClick={() => void review(l, false)}>Reject</button>
            <button type="button" className="button outline" disabled={busy} onClick={() => void review(l, true)}>Approve</button>
          </div>
        </article>
      ))}
      {reported.length > 0 && <h2>Reported comments ({reported.length})</h2>}
      {reported.map((c) => (
        <article className="card" key={c.id}>
          <small>{c.username} on {c.listing_title} · {c.reports} {c.reports === 1 ? 'report' : 'reports'}</small>
          <p className="lines">{c.body}</p>
          <div className="actions">
            <button type="button" className="button outline" disabled={busy} onClick={() => void run(supabase.rpc('dismiss_reports', { p_comment: c.id }))}>Keep</button>
            <button type="button" className="button outline" disabled={busy} onClick={() => void run(supabase.rpc('delete_comment', { p_comment: c.id }))}>Delete</button>
          </div>
        </article>
      ))}
    </main>
  )
}
