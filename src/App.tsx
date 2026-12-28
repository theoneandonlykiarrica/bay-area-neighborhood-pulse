import { ArrowRight, LoaderCircle, UserRound, X } from 'lucide-react'
import { type CSSProperties, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  type Area,
  AREAS,
  COUNTIES,
  EVENT_FILTERS,
  FILTER_TAGS,
  type Filters,
  keywordScores,
  keywordsOf,
  type Listing,
  matchesEventFilters,
  matchesFilters,
  OPEN_NOW,
} from '../supabase/functions/_shared/domain.ts'
import { AccountSheet } from './components/AccountSheet.tsx'
import { AuthSheet } from './components/AuthSheet.tsx'
import { DetailSheet, ListingCard } from './components/ListingCard.tsx'
import { NumberList, NumbersTab } from './components/NumbersTab.tsx'
import { ReviewTab } from './components/ReviewTab.tsx'
import { SubmitTab } from './components/SubmitTab.tsx'
import { WebLookup } from './components/WebLookup.tsx'
import { downloadCalendar } from './lib/format.ts'
import { numbersFor } from './lib/numbers.ts'
import { type Group, GROUPS } from './lib/groups.ts'
import { useAccount, useListings, useSaved, useUser } from './lib/hooks.ts'
import { callFunction, LISTING_COLUMNS, supabase, tabStore } from './lib/supabase.ts'

const TABS = [
  { id: 'resources', label: 'Resources' },
  { id: 'events', label: 'Events' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'saved', label: 'Saved' },
  { id: 'submit', label: 'Submit' },
  { id: 'review', label: 'Review' },
] as const
type Tab = (typeof TABS)[number]['id']

const EVERYWHERE: Area = { city: null, neighborhood: null }

const EXAMPLES = ['free Wi-Fi and quiet workspace', 'same-day food pantry', 'free weekend workshops']

type Search = {
  query: string
  status: 'loading' | 'ai' | 'keywords'
  results: { id: string; reason?: string }[]
}
type Toast = { text: string; action?: { label: string; run: () => void } }

const tabFromHash = (): Tab => TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? 'resources'

const PAGE = 20

// Set just before leaving for Google, read once on the way back.
const RETURN_KEY = 'np.return'
const returning = tabStore.take<{ tab: Tab; openId: string | null }>(RETURN_KEY)
if (returning) window.location.hash = returning.tab

/** Google or Supabase reports a cancelled or failed sign-in in the address. */
const signInFailed = new URLSearchParams(window.location.search).has('error')
if (signInFailed) history.replaceState(null, '', window.location.pathname + window.location.hash)

export default function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [area, setArea] = useState<Area>(EVERYWHERE)
  const [tags, setTags] = useState<string[]>([])
  const [group, setGroup] = useState<Group | null>(null)
  const [shown, setShown] = useState({ key: '', count: PAGE })
  const [eventFilters, setEventFilters] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<Search | null>(null)
  const [openId, setOpenId] = useState<string | null>(returning?.openId ?? null)
  const [auth, setAuth] = useState<{ reason?: string } | null>(null)
  const [toast, setToast] = useState<Toast | null>(signInFailed ? { text: "Sign-in didn't finish. Please try again." } : null)
  const [example, setExample] = useState(0)
  // Listings outside the loaded feed: saved events that ended, and search matches published since.
  const [extra, setExtra] = useState<Listing[]>([])
  const searchRun = useRef(0)

  const { user, recovering, doneRecovering } = useUser()
  const { listings, failed, load, patch } = useListings()
  const { account, setUsername } = useAccount(user)
  const [naming, setNaming] = useState(false)
  const [skippedNaming, setSkippedNaming] = useState(false)
  const needsName = !!account && !account.username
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
    const known = new Set([...listings, ...extra].map((l) => l.id))
    const missing = saved.filter((id) => !known.has(id))
    if (!missing.length) return
    let current = true
    void supabase.from('listings').select(LISTING_COLUMNS).in('id', missing).then(({ data }) => {
      if (current && data?.length) setExtra((prev) => [...prev, ...(data as unknown as Listing[])])
    })
    return () => {
      current = false
    }
  }, [tab, listings, extra, saved])

  const filters: Filters = useMemo(
    () => ({ ...area, tags: tab === 'events' ? [] : tags }),
    [area, tab, tags],
  )

  async function runSearch(text: string, f: Filters, events = tab === 'events' ? eventFilters : []) {
    const run = ++searchRun.current
    setSearch({ query: text, status: 'loading', results: [] })
    let next: Search
    try {
      const { results } = await callFunction<{ results: { listing: Listing; reason: string }[] }>('search-listings', { query: text, ...f, eventFilters: events })
      setExtra((prev) => [...prev, ...results.map((r) => r.listing)])
      next = { query: text, status: 'ai', results: results.map((r) => ({ id: r.listing.id, reason: r.reason })) }
    } catch {
      const found = (listings ?? []).filter((l) => matchesFilters(l, f) && matchesEventFilters(l, events))
      const scores = keywordScores(found, keywordsOf(text))
      next = {
        query: text,
        status: 'keywords',
        results: found
          .map((l, i) => ({ id: l.id, score: scores[i] }))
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
    setArea({ city: next.city, neighborhood: next.neighborhood })
    if (tab !== 'events') setTags(next.tags)
    if (search) void runSearch(search.query, next)
  }

  function changeEventFilters(next: string[]) {
    setEventFilters(next)
    if (search) void runSearch(search.query, filters, next)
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
      setExtra((all) => all.map((l) => (l.id === id ? { ...l, ...update } : l)))
    },
    [patch],
  )

  const byId = new Map([...extra, ...(listings ?? [])].map((l) => [l.id, l]))
  const inGroup = (g: Group, l: Listing) => (g.categories as readonly string[]).includes(l.category)
  const resources = (listings ?? []).filter((l) => l.type === 'resource' && matchesFilters(l, filters))
  const feed =
    tab === 'events'
      ? (listings ?? []).filter((l) => l.type === 'event' && matchesFilters(l, filters) && matchesEventFilters(l, eventFilters))
      : resources.filter((l) => !group || inGroup(group, l))
  if (tab === 'events') feed.sort((a, b) => Date.parse(a.event_date!) - Date.parse(b.event_date!))
  else feed.sort((a, b) => Number(!!b.second_source_url) - Number(!!a.second_source_url))
  const feedKey = JSON.stringify([tab, area, tags, eventFilters, group?.label])
  const visible = shown.key === feedKey ? shown.count : PAGE

  const askToSignIn = (reason: string) => setAuth({ reason })
  const card = (l: Listing, reason?: string) => (
    <ListingCard key={l.id} listing={l} reason={reason} saved={saved.includes(l.id)} signedIn={!!user} askToSignIn={askToSignIn} onSave={save} onChange={change} onOpen={() => setOpenId(l.id)} />
  )
  const open = openId ? byId.get(openId) : undefined
  const browsing = tab === 'resources' || tab === 'events'
  const chips = tab === 'events' ? EVENT_FILTERS : FILTER_TAGS
  const activeChips = tab === 'events' ? eventFilters : tags
  const filtered = activeChips.length > 0 || !!area.city
  const emptyGroup = tab === 'resources' && !!group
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
          <button type="button" className="text-button quiet" onClick={() => setNaming(true)}><UserRound size={16} /> {account?.username ?? 'Account'}</button>
        ) : (
          <button type="button" className="text-button" onClick={() => setAuth({})}><UserRound size={16} /> Sign in</button>
        )}
      </header>
      <nav className="tabs" aria-label="Main">
        {TABS.filter((t) => t.id !== 'review' || account?.is_owner).map(({ id, label }) => (
          <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>

      {browsing && (
        <>
          <div className="hero">
            <h1><label htmlFor="search">What do you need right now?</label></h1>
            <form className="search" role="search" onSubmit={submitSearch}>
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
                aria-label="City or county"
                className="chip"
                value={JSON.stringify({ city: area.city, neighborhood: null })}
                onChange={(e) => changeFilters({ ...filters, ...(JSON.parse(e.target.value) as Area) })}
              >
                <option value={JSON.stringify(EVERYWHERE)}>All Bay Area</option>
                {Object.entries(COUNTIES).map(([county, cities]) => (
                  <optgroup key={county} label={`${county} County`}>
                    {cities.length > 1 && <option value={JSON.stringify({ city: `${county} County`, neighborhood: null })}>All {county} County</option>}
                    {cities.map((city) => <option key={city} value={JSON.stringify({ city, neighborhood: null })}>{city}</option>)}
                  </optgroup>
                ))}
              </select>
              {area.city && AREAS[area.city] && (
                <select
                  aria-label="Neighborhood"
                  className="chip"
                  value={area.neighborhood ?? ''}
                  onChange={(e) => changeFilters({ ...filters, neighborhood: e.target.value || null })}
                >
                  <option value="">All neighborhoods</option>
                  {AREAS[area.city].map((n) => <option key={n}>{n}</option>)}
                </select>
              )}
              {chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="chip"
                  aria-pressed={activeChips.includes(c)}
                  onClick={() => (tab === 'events' ? changeEventFilters(flip(eventFilters, c)) : changeFilters({ ...filters, tags: flip(tags, c) }))}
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
                      return l ? [card(l, r.reason)] : []
                    })}
                    query={search.query}
                    onClear={clearSearch}
                  >
                    {tab === 'resources' && !tags.includes(OPEN_NOW) && (
                      <WebLookup
                        key={JSON.stringify([search.query, filters])}
                        query={search.query}
                        filters={filters}
                        empty={!search.results.length}
                        shownIds={search.results.map((r) => r.id)}
                        onListed={(found) => setExtra((prev) => [...prev, ...found])}
                        card={(l, reason) => card(byId.get(l.id) ?? l, reason)}
                      />
                    )}
                  </SearchResults>
                )}
              </section>
            ) : (
              <section>
                {tab === 'resources' && (
                  <div className="groups" role="group" aria-label="Browse by category">
                    {GROUPS.map((g) => (
                      <button key={g.label} type="button" style={{ '--group': g.color } as CSSProperties} aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>
                        <span className="sign"><g.Icon size={20} /></span>
                        <span>{g.label}</span>
                        {listings && <small>{resources.filter((l) => inGroup(g, l)).length || ''}</small>}
                      </button>
                    ))}
                  </div>
                )}
                <h2>{tab === 'events' ? 'Coming up nearby' : (group?.label ?? 'Verified resources')}</h2>
                {!listings ? loading : feed.length ? (
                  <>
                    {feed.slice(0, visible).map((l) => card(l))}
                    {feed.length > visible && (
                      <button type="button" className="button outline" onClick={() => setShown({ key: feedKey, count: visible + PAGE })}>
                        Show more ({feed.length - visible} left)
                      </button>
                    )}
                  </>
                ) : (
                  <div className="empty">
                    <p>{filtered ? 'Nothing matches those filters right now.' : emptyGroup ? `No ${group!.label} listings yet. Know a good one?` : 'Nothing is listed yet.'}</p>
                    {filtered ? (
                      <button type="button" className="button outline" onClick={() => { setArea(EVERYWHERE); setTags([]); setGroup(null); setEventFilters([]) }}>Clear filters</button>
                    ) : (
                      <a className="button" href="#submit">{emptyGroup ? 'Add one' : 'Add the first one'}</a>
                    )}
                  </div>
                )}
              </section>
            )}
          </main>
        </>
      )}

      {tab === 'numbers' && <NumbersTab />}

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
          askToSignIn={askToSignIn}
          onSent={() => setToast({ text: "Sent. We'll check it before it goes live. Thank you for sharing." })}
        />
      </div>

      {tab === 'review' && (account?.is_owner
        ? <ReviewTab onApproved={() => void load()} />
        : <main className="page"><h1>Review</h1><p className="hint">Only the site owner can see this page.</p></main>)}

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

      {open && <DetailSheet key={open.id} viewer={{ signedIn: !!user, username: account?.username ?? null, isOwner: !!account?.is_owner, askForUsername: () => setNaming(true) }} listing={open} saved={saved.includes(open.id)} signedIn={!!user} askToSignIn={askToSignIn} onSave={save} onChange={change} onClose={() => setOpenId(null)} />}
      {recovering ? (
        <AuthSheet key="reset" initial="reset" onClose={doneRecovering} />
      ) : (
        auth && <AuthSheet initial="in" reason={auth.reason} onLeave={() => tabStore.set(RETURN_KEY, { tab, openId })} onClose={() => setAuth(null)} />
      )}
      {user && !recovering && !auth && (naming || (needsName && !skippedNaming)) && (
        <AccountSheet username={account?.username ?? null} onSaved={setUsername} onClose={() => { setNaming(false); setSkippedNaming(true) }} />
      )}
    </div>
  )
}

function SearchResults({ cards, query, onClear, children }: { cards: React.ReactNode[]; query: string; onClear: () => void; children?: React.ReactNode }) {
  const matching = numbersFor(query)
  const numbers = matching.length || cards.length ? matching : numbersFor('211')
  return (
    <>
      {cards}
      {!cards.length && (
        <div className="empty">
          <p>We don't have a listing for that yet. Try other words or fewer filters.</p>
          <button type="button" className="button outline" onClick={onClear}>Browse everything</button>
        </div>
      )}
      {numbers.length > 0 && (
        <section className="numbers">
          <h2>Numbers that can help</h2>
          <NumberList numbers={numbers} />
        </section>
      )}
      {children}
    </>
  )
}
