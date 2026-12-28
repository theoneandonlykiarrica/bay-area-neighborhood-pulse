export const CATEGORIES = [
  'Food & Essentials',
  'Food Banks',
  'Workspaces & Wi-Fi',
  'Career & Workshops',
  'Health & Wellness',
  'Hospitals & Clinics',
  'Family Support',
  'Schools & Youth',
  'Community Gatherings',
  'Parks & Outdoors',
  'Libraries & Museums',
  'Churches & Faith',
  'Legal Aid & Attorneys',
  'Tax Services & Offices',
  'City & State Services',
  'Nonprofits',
] as const

/** The cities and towns of the nine Bay Area counties. The database checks these names too. */
export const COUNTIES: Record<string, readonly string[]> = {
  Alameda: ['Alameda', 'Albany', 'Berkeley', 'Dublin', 'Emeryville', 'Fremont', 'Hayward', 'Livermore', 'Newark', 'Oakland', 'Piedmont', 'Pleasanton', 'San Leandro', 'Union City'],
  'Contra Costa': ['Antioch', 'Brentwood', 'Clayton', 'Concord', 'Danville', 'El Cerrito', 'Hercules', 'Lafayette', 'Martinez', 'Moraga', 'Oakley', 'Orinda', 'Pinole', 'Pittsburg', 'Pleasant Hill', 'Richmond', 'San Pablo', 'San Ramon', 'Walnut Creek'],
  Marin: ['Belvedere', 'Corte Madera', 'Fairfax', 'Larkspur', 'Mill Valley', 'Novato', 'Ross', 'San Anselmo', 'San Rafael', 'Sausalito', 'Tiburon'],
  Napa: ['American Canyon', 'Calistoga', 'Napa', 'St. Helena', 'Yountville'],
  'San Francisco': ['San Francisco'],
  'San Mateo': ['Atherton', 'Belmont', 'Brisbane', 'Burlingame', 'Colma', 'Daly City', 'East Palo Alto', 'Foster City', 'Half Moon Bay', 'Hillsborough', 'Menlo Park', 'Millbrae', 'Pacifica', 'Portola Valley', 'Redwood City', 'San Bruno', 'San Carlos', 'San Mateo', 'South San Francisco', 'Woodside'],
  'Santa Clara': ['Campbell', 'Cupertino', 'Gilroy', 'Los Altos', 'Los Altos Hills', 'Los Gatos', 'Milpitas', 'Monte Sereno', 'Morgan Hill', 'Mountain View', 'Palo Alto', 'San Jose', 'Santa Clara', 'Saratoga', 'Sunnyvale'],
  Solano: ['Benicia', 'Dixon', 'Fairfield', 'Rio Vista', 'Suisun City', 'Vacaville', 'Vallejo'],
  Sonoma: ['Cloverdale', 'Cotati', 'Healdsburg', 'Petaluma', 'Rohnert Park', 'Santa Rosa', 'Sebastopol', 'Sonoma', 'Windsor'],
}
export const CITIES = Object.values(COUNTIES).flat()

/** Other spellings the federal data uses. */
export const CITY_SPELLINGS: Record<string, string> = { 'Saint Helena': 'St. Helena', Suisun: 'Suisun City' }

export function cityNamed(name: string) {
  const known = CITY_SPELLINGS[name] ?? name
  return CITIES.find((c) => c.toLowerCase() === known.toLowerCase())
}

/** Neighborhoods people can pick, for the cities that have them. */
export const AREAS: Record<string, readonly string[]> = {
  'San Francisco': ['Mission', 'Bayview', 'SOMA', 'Sunset', 'Tenderloin', 'Western Addition'],
  Oakland: ['Downtown', 'Chinatown', 'West Oakland', 'East Oakland', 'Fruitvale', 'Temescal'],
  'San Jose': ['Downtown', 'East San Jose', 'Alum Rock', 'Berryessa', 'Evergreen', 'Willow Glen'],
  Berkeley: ['Downtown', 'North Berkeley', 'South Berkeley', 'West Berkeley'],
}
export const NEIGHBORHOODS = [...new Set(Object.values(AREAS).flat())]

/** The cities behind a city filter, which can also be a whole county, such as "Marin County". */
export const citiesIn = (place: string): readonly string[] =>
  CITIES.includes(place) ? [place] : COUNTIES[place.replace(/ County$/, '')] ?? []

/** Keeps a city and neighborhood only when they are covered and belong together. */
export function cleanArea(city: unknown, neighborhood: unknown): Area {
  const known = CITIES.includes(city as string) ? (city as string) : null
  const inCity = known && AREAS[known]?.includes(neighborhood as string)
  return { city: known, neighborhood: inCity ? (neighborhood as string) : null }
}

export const OPEN_NOW = 'Open Now'
export const MAX_HOURS_ROWS = 50
export const PHONE_PATTERN = String.raw`[0-9+\(][0-9 \(\)+.\-]{2,24}(([xX]|[eE]xt\.?) ?[0-9]{1,6})?`
/** Tags a listing stores. "Open Now" is worked out from its hours instead. */
export const STORED_TAGS = ['Free', 'Walk-Ins Welcome', 'Family-Friendly', 'Transit Accessible', 'No ID Needed', 'LGBTQ+ Friendly', 'Black-Owned', 'Culturally Welcoming'] as const
export const FILTER_TAGS = [OPEN_NOW, ...STORED_TAGS] as const

export type HoursRow = { days: number[]; open: string; close: string }

export type Listing = {
  id: string
  type: 'resource' | 'event'
  title: string
  category: string
  city: string
  neighborhood: string
  address: string
  phone: string
  transit_note: string
  cost: string
  eligibility: string
  schedule_text: string
  hours: HoursRow[] | null
  event_date: string | null
  event_end: string | null
  what_to_know: string[]
  tags: string[]
  source_type: 'official_dataset' | 'scraped' | 'community_submitted'
  source_url: string | null
  second_source_url: string | null
  last_verified_at: string
  flag_count: number
  created_at: string
}

export type Area = { city: string | null; neighborhood: string | null }
export type Filters = Area & { tags: string[] }

const SF = 'America/Los_Angeles'
const DAY_MS = 86_400_000
const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: SF,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** San Francisco calendar date, clock time and weekday (0 = Sunday) for an instant. */
export function sfParts(at: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(at).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`
  return { date, time: `${p.hour}:${p.minute}`, weekday: new Date(`${date}T00:00:00Z`).getUTCDay() }
}

/** Converts "YYYY-MM-DDTHH:mm" San Francisco wall time to an ISO instant. */
export function sfLocalToIso(local: string): string {
  const asUtc = Date.parse(`${local.slice(0, 16)}:00Z`)
  let guess = asUtc
  for (let i = 0; i < 2; i++) {
    const p = sfParts(new Date(guess))
    guess += asUtc - Date.parse(`${p.date}T${p.time}:00Z`)
  }
  return new Date(guess).toISOString()
}

/** False for the hour San Francisco clocks skip in spring. */
export function sfTimeExists(local: string) {
  const p = sfParts(new Date(sfLocalToIso(local)))
  return `${p.date}T${p.time}` === local.slice(0, 16)
}

export function isOpenNow(l: Pick<Listing, 'type' | 'hours' | 'tags' | 'event_date' | 'event_end'>, now = new Date()) {
  if (l.type === 'event') {
    return !!l.event_date && !!l.event_end && Date.parse(l.event_date) <= +now && +now < Date.parse(l.event_end)
  }
  if (!l.hours) return l.tags.includes(OPEN_NOW)
  const { time, weekday } = sfParts(now)
  const yesterday = (weekday + 6) % 7
  return l.hours.some(({ days, open, close }) =>
    close > open
      ? days.includes(weekday) && time >= open && time < close
      : (days.includes(weekday) && time >= open) || (days.includes(yesterday) && time < close),
  )
}

export function isExpired(l: Pick<Listing, 'type' | 'event_date' | 'event_end'>, now = new Date()) {
  const end = l.event_end ?? l.event_date
  return l.type === 'event' && !!end && Date.parse(end) < +now
}

/** San Francisco calendar dates an event covers. One ending at midnight doesn't cover the next day. */
function dateSpan(start: string, end?: string | null) {
  const last = end ? Math.max(Date.parse(start), Date.parse(end) - 1) : Date.parse(start)
  return [sfParts(new Date(start)).date, sfParts(new Date(last)).date]
}

export function isToday(start: string | null, end?: string | null, now = new Date()) {
  if (!start) return false
  const [first, last] = dateSpan(start, end)
  const today = sfParts(now).date
  return first <= today && today <= last
}

export function isThisWeekend(start: string | null, end?: string | null, now = new Date()) {
  if (!start) return false
  const [first, last] = dateSpan(start, end).map((d) => Date.parse(d))
  const today = sfParts(now)
  const day = Date.parse(today.date)
  const saturday = today.weekday === 0 ? day - DAY_MS : day + (6 - today.weekday) * DAY_MS
  return first <= saturday + DAY_MS && last >= saturday
}

export function isFree(l: Pick<Listing, 'cost' | 'tags'>) {
  return l.tags.includes('Free') || /^free\b/i.test(l.cost)
}

export function matchesFilters(l: Pick<Listing, 'type' | 'city' | 'neighborhood' | 'cost' | 'tags' | 'hours' | 'event_date' | 'event_end'>, f: Filters, now = new Date()) {
  if (f.city && !citiesIn(f.city).includes(l.city)) return false
  if (f.neighborhood && l.neighborhood !== f.neighborhood) return false
  return f.tags.every((t) => (t === OPEN_NOW ? isOpenNow(l, now) : t === 'Free' ? isFree(l) : l.tags.includes(t)))
}

export const EVENT_FILTERS = ['Today', 'This Weekend', 'Free', 'Workshops'] as const

/** With any event filter on, only events match. Day filters widen each other. */
export function matchesEventFilters(l: Listing, active: string[]) {
  if (!active.length) return true
  if (l.type !== 'event') return false
  const days = [active.includes('Today') && isToday(l.event_date, l.event_end), active.includes('This Weekend') && isThisWeekend(l.event_date, l.event_end)]
  const wantsDay = active.includes('Today') || active.includes('This Weekend')
  return (
    (!wantsDay || days.some(Boolean)) &&
    (!active.includes('Free') || isFree(l)) &&
    (!active.includes('Workshops') || l.category === 'Career & Workshops')
  )
}

const STOP_WORDS = new Set(
  'a an and any are at for from i in is it me my near need of on or some that the there to want what where with now right'.split(' '),
)

export function keywordsOf(text: string) {
  return [...new Set(text.toLowerCase().match(/[\p{L}\p{N}-]+/gu) ?? [])].filter((w) => w.length > 1 && !STOP_WORDS.has(w))
}

const stemOf = (w: string) => (w.length > 4 ? w.replace(/s$/, '') : w)
/** Hyphenated words are kept whole, split and joined, so "income" finds "low-income" and "wifi" finds "Wi-Fi". */
const searchText = (...parts: string[]) => {
  const text = ` ${parts.join(' ').toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, ' ')}`
  return text + text.replaceAll('-', ' ') + text.replaceAll('-', '')
}

/**
 * Scores listings by the words they share with a search, counting only the start of a word, so "rent" finds "rental" but not "Brentwood".
 * Rare words count for more, so "shelter" outweighs "center", and `extra` words count half as much as the person's own.
 */
export function keywordScores(listings: Listing[], words: string[], extra: string[] = []) {
  const texts = listings.map((l) => ({
    title: searchText(l.title),
    body: searchText(l.category, l.city, l.neighborhood, l.cost, l.eligibility, l.schedule_text, l.transit_note, ...l.what_to_know, ...l.tags),
  }))
  const own = new Set(words.map(stemOf))
  const scores = listings.map(() => 0)
  for (const stem of new Set([...own, ...extra.map(stemOf)])) {
    const hits = texts.map(({ title, body }) => (title.includes(` ${stem}`) ? 2 : 0) + (body.includes(` ${stem}`) ? 1 : 0))
    const rarity = Math.log(1 + listings.length / (1 + hits.filter(Boolean).length))
    hits.forEach((hit, i) => (scores[i] += hit * rarity * (own.has(stem) ? 1 : 0.5)))
  }
  return scores
}

/** Whether every word appears in the listing's name, such as "food bank" in "Alameda County Community Food Bank". */
export function namedLike(l: Listing, words: string[]) {
  const title = searchText(l.title)
  return words.length > 0 && words.every((w) => title.includes(` ${stemOf(w)}`))
}

/** Reads every row, because the database returns at most 1,000 per request. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + 999)
    if (error) throw error
    const got = data as T[]
    rows.push(...got)
    if (got.length < 1000) return rows
  }
}
