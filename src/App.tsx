import { ArrowRight, Bookmark, CalendarDays, HeartHandshake, LoaderCircle, PlusCircle, UserRound, X } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FILTER_TAGS,
  type Filters,
  isFree,
  isThisWeekend,
  isToday,
  keywordScore,
  keywordsOf,
  type Listing,
  matchesFilters,
  NEIGHBORHOODS,
} from '../supabase/functions/_shared/domain.ts'
import { AuthSheet } from './components/AuthSheet.tsx'
import { DetailSheet, ListingCard } from './components/ListingCard.tsx'
import { SubmitTab } from './components/SubmitTab.tsx'
import { downloadCalendar } from './lib/format.ts'
import { useListings, useSaved, useUser } from './lib/hooks.ts'
import { callFunction, LISTING_COLUMNS, supabase } from './lib/supabase.ts'

const TABS = [
  { id: 'resources', label: 'Resources', Icon: HeartHandshake },
  { id: 'events', label: 'Events', Icon: CalendarDays },
  { id: 'saved', label: 'Saved', Icon: Bookmark },
  { id: 'submit', label: 'Submit', Icon: PlusCircle },
] as const
type Tab = (typeof TABS)[number]['id']

const EVENT_FILTERS = ['Today', 'This Weekend', 'Free', 'Workshops'] as const
const EXAMPLES = ['free Wi-Fi and quiet workspace', 'same-day food pantry', 'free weekend workshops']

type Search = {
  query: string
  status: 'loading' | 'ai' | 'keywords'
  results: { id: string; reason?: string }[]
}
type Toast = { text: string; action?: { label: string; run: () => void } }

const tabFromHash = (): Tab => TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? 'resources'

function matchesEventFilters(l: Listing, active: string[]) {
  const days = [active.includes('Today') && isToday(l.event_date, l.event_end), active.includes('This Weekend') && isThisWeekend(l.event_date, l.event_end)]
  const wantsDay = active.includes('Today') || active.includes('This Weekend')
  return (
    (!wantsDay || days.some(Boolean)) &&
    (!active.includes('Free') || isFree(l)) &&
    (!active.includes('Workshops') || l.category === 'Career & Workshops')
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [neighborhood, setNeighborhood] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [eventFilters, setEventFilters] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<Search | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [auth, setAuth] = useState<{ reason?: string } | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [example, setExample] = useState(0)
  const [past, setPast] = useState<Listing[]>([])
  const searchRun = useRef(0)

  const { user, recovering, doneRecovering } = useUser()
  const { listings, failed, load, patch, add } = useListings()
  const showError = useCallback((text: string) => setToast({ text }), [])
  const { saved, toggle } = useSaved(user, showError)

  const clearSearch = useCallback(() => {
    searchRun.current++
    setSearch(null)
    setQuery('')
  }, [])

  useEffect(() => {
    const onHash = () => {
      setTab(tabFromHash())
      clearSearch()
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [clearSearch])

  useEffect(() => {
    const timer = setInterval(() => setExample((n) => (n + 1) % EXAMPLES.length), 4000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(timer)
  }, [toast])

  // Saved events that already ended are no longer in the main feed.
  useEffect(() => {
    if (tab !== 'saved' || !listings) return
    const known = new Set([...listings, ...past].map((l) => l.id))
    const missing = saved.filter((id) => !known.has(id))
    if (!missing.length) return
    let current = true
    void supabase.from('listings').select(LISTING_COLUMNS).in('id', missing).then(({ data }) => {
      if (current && data?.length) setPast((prev) => [...prev, ...(data as unknown as Listing[])])
    })
    return () => {
      current = false
    }
  }, [tab, listings, past, saved])

  const filters: Filters = useMemo(
    () => ({ neighborhood, tags: tab === 'events' ? [] : tags }),
    [neighborhood, tab, tags],
  )

  async function runSearch(text: string, f: Filters) {
    const run = ++searchRun.current
    setSearch({ query: text, status: 'loading', results: [] })
    let next: Search
    try {
      const { results } = await callFunction<{ results: { listing: Listing; reason: string }[] }>('search-listings', { query: text, ...f })
      next = { query: text, status: 'ai', results: results.map((r) => ({ id: r.listing.id, reason: r.reason })) }
    } catch {
      const words = keywordsOf(text)
      next = {
        query: text,
        status: 'keywords',
        results: (listings ?? [])
          .filter((l) => matchesFilters(l, f))
          .map((l) => ({ id: l.id, score: keywordScore(l, words) }))
          .filter((r) => r.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 6)
          .map(({ id }) => ({ id })),
      }
    }
    if (run === searchRun.current) setSearch(next)
  }

  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const text = query.trim()
    if (text.length < 2) return
    window.scrollTo(0, 0)
    ;(document.activeElement as HTMLElement | null)?.blur()
    void runSearch(text, filters)
  }

  function changeFilters(next: Filters) {
    setNeighborhood(next.neighborhood)
    if (tab !== 'events') setTags(next.tags)
    if (search) void runSearch(search.query, next)
  }

  async function save(l: Listing) {
    const adding = !saved.includes(l.id)
    if ((await toggle(l.id)) && adding && l.type === 'event') {
      setToast({
        text: 'Saved. Add it to your calendar to get an alert 2 hours before.',
        action: { label: 'Add to calendar', run: () => downloadCalendar(l) },
      })
    }
  }

  const change = useCallback(
    (id: string, update: Partial<Listing>) => {
      patch(id, update)
      setPast((all) => all.map((l) => (l.id === id ? { ...l, ...update } : l)))
    },
    [patch],
  )

  const byId = new Map([...past, ...(listings ?? [])].map((l) => [l.id, l]))
  const feed = (listings ?? []).filter((l) =>
    tab === 'events'
      ? l.type === 'event' && matchesFilters(l, filters) && matchesEventFilters(l, eventFilters)
      : l.type === 'resource' && matchesFilters(l, filters),
  )
  if (tab === 'events') feed.sort((a, b) => Date.parse(a.event_date!) - Date.parse(b.event_date!))

  const card = (l: Listing, reason?: string) => (
    <ListingCard key={l.id} listing={l} reason={reason} saved={saved.includes(l.id)} onSave={save} onChange={change} onOpen={() => setOpenId(l.id)} />
  )
  const open = openId ? byId.get(openId) : undefined
  const browsing = tab === 'resources' || tab === 'events'
  const chips = tab === 'events' ? EVENT_FILTERS : FILTER_TAGS
  const activeChips = tab === 'events' ? eventFilters : tags
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

  const loading = failed ? (
    <div className="empty">
      <p>We couldn't load listings. Check your connection and try again.</p>
      <button type="button" className="button" onClick={() => void load()}>Try again</button>
    </div>
  ) : (
    <div aria-busy="true" aria-label="Loading listings">
      <div className="card skeleton" />
      <div className="card skeleton" />
    </div>
  )

  return (
    <div className="app">
      <header className="masthead">
        <a className="wordmark" href="#resources">Neighborhood Pulse</a>
        {user ? (
          <button type="button" className="text-button quiet" onClick={() => void supabase.auth.signOut()}>Sign out</button>
        ) : (
          <button type="button" className="text-button" onClick={() => setAuth({})}><UserRound size={16} /> Sign in</button>
        )}
      </header>

      {browsing && (
        <>
          <h1 className="ask"><label htmlFor="search">What do you need right now?</label></h1>
          <div className="searchbar">
            <form role="search" onSubmit={submitSearch}>
              <input
                id="search"
                type="text"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={300}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`e.g., '${EXAMPLES[example]}'`}
              />
              {(query || search) && (
                <button type="button" className="icon-button" aria-label="Clear search" onClick={clearSearch}><X size={18} /></button>
              )}
              <button className="go" aria-label="Search" disabled={search?.status === 'loading'}>
                {search?.status === 'loading' ? <LoaderCircle className="spin" size={20} /> : <ArrowRight size={20} />}
              </button>
            </form>
            <div className="chips" key={tab}>
              <select
                aria-label="Neighborhood"
                className="chip"
                value={neighborhood ?? ''}
                onChange={(e) => changeFilters({ ...filters, neighborhood: e.target.value || null })}
              >
                <option value="">All SF</option>
                {NEIGHBORHOODS.map((n) => <option key={n}>{n}</option>)}
              </select>
              {chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="chip"
                  aria-pressed={activeChips.includes(c)}
                  onClick={() => (tab === 'events' ? setEventFilters(flip(eventFilters, c)) : changeFilters({ ...filters, tags: flip(tags, c) }))}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <main className="page">
            {search ? (
              <section aria-live="polite">
                <h2>{search.status === 'loading' ? 'Looking around the neighborhood…' : 'Best matches'}</h2>
                {search.status === 'keywords' && (
                  <p className="notice">AI search is unavailable right now, so these are plain keyword matches.</p>
                )}
                {search.status === 'loading' ? (
                  <div className="card skeleton" />
                ) : (
                  <SearchResults
                    cards={search.results.flatMap((r) => {
                      const l = byId.get(r.id)
                      return l && (tab !== 'events' || !eventFilters.length || (l.type === 'event' && matchesEventFilters(l, eventFilters)))
                        ? [card(l, r.reason)]
                        : []
                    })}
                    onClear={clearSearch}
                  />
                )}
              </section>
            ) : (
              <section>
                <h2>{tab === 'events' ? 'Coming up nearby' : 'Verified resources'}</h2>
                {!listings ? loading : feed.length ? feed.map((l) => card(l)) : (
                  <div className="empty">
                    <p>{activeChips.length || neighborhood ? 'Nothing matches those filters right now.' : 'Nothing is listed yet.'}</p>
                    {activeChips.length || neighborhood ? (
                      <button type="button" className="button outline" onClick={() => { setNeighborhood(null); setTags([]); setEventFilters([]) }}>Clear filters</button>
                    ) : (
                      <a className="button" href="#submit">Add the first one</a>
                    )}
                  </div>
                )}
              </section>
            )}
          </main>
        </>
      )}

      {tab === 'saved' && (
        <main className="page">
          <h1>Saved</h1>
          {!user && saved.length > 0 && (
            <p className="hint">
              Saved on this device only.{' '}
              <button type="button" className="text-button" onClick={() => setAuth({ reason: 'Your saved list will move to your account.' })}>Sign in to keep them</button>
            </p>
          )}
          {!listings ? loading : saved.some((id) => byId.has(id)) ? (
            saved.flatMap((id) => (byId.has(id) ? [card(byId.get(id)!)] : []))
          ) : (
            <div className="empty">
              <p>Tap Save on a resource or Remind Me on an event, and it will wait for you here.</p>
              <a className="button" href="#resources">Browse resources</a>
            </div>
          )}
        </main>
      )}

      <div hidden={tab !== 'submit'}>
        <SubmitTab
          signedIn={!!user}
          askToSignIn={(reason) => setAuth({ reason })}
          onPublished={(l) => {
            add(l)
            window.location.hash = l.type === 'event' ? '#events' : '#resources'
            setNeighborhood(null)
            setTags([])
            setEventFilters([])
            setToast({ text: 'Published. Thank you for sharing it.', action: { label: 'View', run: () => setOpenId(l.id) } })
          }}
        />
      </div>

      <nav className="tabs" aria-label="Main">
        {TABS.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>
            <Icon size={22} strokeWidth={tab === id ? 2.3 : 1.8} />
            {label}
          </a>
        ))}
      </nav>

      <div className="toast-area" role="status">
        {toast && (
          <div className="toast">
            <span>{toast.text}</span>
            {toast.action && (
              <button type="button" onClick={() => { toast.action!.run(); setToast(null) }}>{toast.action.label}</button>
            )}
          </div>
        )}
      </div>

      {open && <DetailSheet listing={open} saved={saved.includes(open.id)} onSave={save} onChange={change} onClose={() => setOpenId(null)} />}
      {recovering ? (
        <AuthSheet key="reset" initial="reset" onClose={doneRecovering} />
      ) : (
        auth && <AuthSheet initial="in" reason={auth.reason} onClose={() => setAuth(null)} />
      )}
    </div>
  )
}

function SearchResults({ cards, onClear }: { cards: React.ReactNode[]; onClear: () => void }) {
  if (cards.length) return cards
  return (
    <div className="empty">
      <p>We didn't find a good match. Try other words or fewer filters.</p>
      <button type="button" className="button outline" onClick={onClear}>Browse everything</button>
    </div>
  )
}
