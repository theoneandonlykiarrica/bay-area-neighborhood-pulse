import { Clock, ExternalLink, Globe, LoaderCircle, MapPin, Navigation, Phone, Ticket } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Filters, Listing } from '../../supabase/functions/_shared/domain.ts'
import type { WebListing } from '../../supabase/functions/_shared/lookup.ts'
import { directionsUrl, phoneLink, scheduleLines, shortAddress } from '../lib/format.ts'
import { callFunction } from '../lib/supabase.ts'

type Found = { listed: Listing[]; waiting: WebListing[] }
type Props = {
  query: string
  filters: Filters
  empty: boolean
  shownIds: string[]
  onListed: (l: Listing[]) => void
  card: (l: Listing, reason?: string) => ReactNode
}

const unsure = (l: Pick<Listing, 'neighborhood'>, neighborhood: string | null) =>
  neighborhood && !l.neighborhood ? `We couldn't confirm it's in ${neighborhood}.` : undefined

/** Looks for places the directory is missing. New ones wait for the owner, so they are marked as not reviewed. */
export function WebLookup({ query, filters, empty, shownIds, onListed, card }: Props) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [found, setFound] = useState<Found>({ listed: [], waiting: [] })
  const [error, setError] = useState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function look() {
    setState('loading')
    setError('')
    try {
      const result = await callFunction<Found>('lookup-listings', { query, ...filters })
      if (!mounted.current) return
      onListed(result.listed)
      setFound(result)
      setState('done')
    } catch (e) {
      if (!mounted.current) return
      setError(e instanceof Error ? e.message : 'Web lookup is unavailable right now. Please try again later.')
      setState('idle')
    }
  }

  const listed = found.listed.filter((l) => !shownIds.includes(l.id))
  return (
    <section className="lookup" aria-live="polite">
      {state === 'done' ? (
        <>
          {listed.length > 0 && <h2>Also in our listings</h2>}
          {listed.map((l) => card(l, unsure(l, filters.neighborhood)))}
          {found.waiting.length > 0 && <h2>Found on the web</h2>}
          {found.waiting.map((l) => <WebCard key={l.external_id} listing={l} neighborhood={filters.neighborhood} />)}
          {!listed.length && !found.waiting.length && (
            <p className="hint">We looked, but couldn't confirm {empty ? 'a place' : 'another place'} on its own website. Try different words, or call 211 for help finding one.</p>
          )}
        </>
      ) : (
        <>
          <h2>{empty ? 'Want us to check the web?' : 'Not what you need?'}</h2>
          <p className="hint">
            {state === 'loading'
              ? "Checking places' own websites. This can take up to a minute."
              : 'AI can look for more places and check their own websites. Your search words are sent to a web search service, so leave out names and private details.'}
          </p>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="button" disabled={state === 'loading'} onClick={() => void look()}>
            {state === 'loading' ? <><LoaderCircle className="spin" size={16} /> Checking sources…</> : <><Globe size={16} /> Look on the web</>}
          </button>
        </>
      )}
    </section>
  )
}

function WebCard({ listing: l, neighborhood }: { listing: WebListing; neighborhood: string | null }) {
  const phone = l.phone && phoneLink(l.phone)
  return (
    <article className="card">
      <div className="status">
        <span className="fresh stale">Not reviewed yet</span>
      </div>
      <h3>{l.title}</h3>
      <p className="reason">
        AI found this on the place's own website{l.second_source_url && ', and a second site has the same address and phone'}. {unsure(l, neighborhood)} Call or check the website before you go.
      </p>
      <ul className="facts">
        <li><Clock size={18} aria-label="When" /> <span className="lines">{scheduleLines(l.schedule_text)}</span></li>
        <li><MapPin size={18} aria-label="Where" /> {shortAddress(l)}</li>
        {phone && <li><Phone size={18} aria-label="Phone" /> <a href={phone.href}>{phone.label}</a></li>}
        <li><Ticket size={18} aria-label="Cost and who can come" /> <span><strong>{l.cost}</strong>{l.eligibility && `. ${l.eligibility}`}</span></li>
      </ul>
      <div className="actions">
        <a className="button outline" href={directionsUrl(l)} target="_blank" rel="noreferrer"><Navigation size={16} /> Get Directions</a>
        <a className="button outline" href={l.source_url!} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Website</a>
      </div>
    </article>
  )
}
