import { cityNamed, CITIES, type Listing, STORED_TAGS } from './domain.ts'
import { ZIP_NEIGHBORHOODS } from './sources.ts'

export type Page = { url: string; title: string; text: string }
/** The facts from `offers` down are quotes, copied word for word from the place's own website. */
export type Details = {
  found: boolean
  official_page: number
  title: string
  category: string
  city: string | null
  street: string
  phone: string
  offers: string
  cost: string
  eligibility: string
  schedule: string
  what_to_know: string[]
  tags: { tag: string; quote: string }[]
}
export type WebListing = Omit<Listing, 'id' | 'flag_count' | 'created_at' | 'transit_note' | 'hours' | 'event_date' | 'event_end'> & { external_id: string }

/** Sites that describe other people's places. They can back up a fact but can't be a place's own website. */
export const DIRECTORIES = ['yelp.com', 'facebook.com', 'instagram.com', 'reddit.com', 'x.com', 'tiktok.com', 'youtube.com', 'linkedin.com', 'pinterest.com', 'nextdoor.com', 'mapquest.com', 'yellowpages.com', 'wikipedia.org', 'eventbrite.com']

export const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '').split('.').slice(-2).join('.')

const isDirectory = (url: string) => {
  const host = new URL(url).hostname
  return DIRECTORIES.includes(siteOf(url)) || /(^|\.)(\w*211\w*)\./.test(host)
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}$]/gu, '')
/** The page's own words for a quote, or "" when the page doesn't have them. Ignores case, spacing and punctuation. */
function passage(text: string, quote: string) {
  const wanted = squash(quote)
  if (wanted.length < 4) return ''
  const letters = [...text.matchAll(/[\p{L}\p{N}$]/gu)]
  const flat = letters.map((m) => m[0].toLowerCase()).join('')
  const isWord = (c = '') => /[\p{L}\p{N}]/u.test(c)
  for (let at = flat.indexOf(wanted); at >= 0; at = flat.indexOf(wanted, at + 1)) {
    const start = letters[at]?.index
    const end = letters[at + wanted.length - 1]?.index
    if (start === undefined || end === undefined || isWord(text[start - 1]) || isWord(text[end + 1])) continue
    const words = text.slice(start, end + 1).replace(/\s+/g, ' ')
    // A sign after the last word can change its meaning, as in "18+".
    if (squash(words) === wanted) return words + (text.slice(end + 1).match(/^[+%]/)?.[0] ?? '')
  }
  return ''
}
const digits = (s: string) => s.replace(/\D/g, '').replace(/^1(?=\d{10})/, '')

const SHORT: Record<string, string> = {
  north: 'n', south: 's', east: 'e', west: 'w', street: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', road: 'rd', drive: 'dr',
  lane: 'ln', court: 'ct', place: 'pl', parkway: 'pkwy', highway: 'hwy', square: 'sq', terrace: 'ter', suite: 'ste', international: 'intl',
}
/** Addresses as plain words, so "123 North Main Street" and "123 N. Main St" are the same. */
const canonical = (s: string) =>
  ` ${s.toLowerCase().replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map((w) => SHORT[w] ?? w).join(' ')} `

const hasPhone = (text: string, phone: string) =>
  (text.match(/\+?1?[\s.-]*\(?\d{3}\)?[\s.\-–]*\d{3}[\s.\-–]*\d{4}(?!\d)/g) ?? []).some((p) => digits(p) === phone)

const CITY_WORDS = CITIES.map((name) => ({ name, words: canonical(name) }))
const OTHER_STREET = / \d+ (?:\S+ ){1,4}(st|ave|blvd|rd|dr|ln|ct|pl|pkwy|hwy|way|ter|sq) /

const HEADING_EXTRAS = /\b(address|location|office|branch|campus|site)\b/g

/**
 * Finds the street as part of one address in this city, so two branches are never mixed. The city can follow the street
 * or be a heading just above it. Null when it isn't there, otherwise its ZIP or "".
 */
function zipAt(text: string, street: string, city: string) {
  const lines = text.split('\n').map((line) => canonical(line).trim()).filter(Boolean)
  const wanted = canonical(street)
  let found: string | null = null
  for (const [i, line] of lines.entries()) {
    const page = ` ${[line, ...lines.slice(i + 1, i + 6)].join(' ')} `
    for (let at = page.indexOf(wanted); at >= 0 && at <= line.length; at = page.indexOf(wanted, at + 1)) {
      const after = page.slice(at + wanted.length - 1, at + wanted.length + 80)
      const next = CITY_WORDS.map((c) => ({ ...c, at: after.indexOf(c.words) })).filter((c) => c.at >= 0)
        .sort((a, b) => a.at - b.at || b.words.length - a.words.length)[0]
      const between = after.slice(0, next ? next.at + 1 : undefined)
      const follows = next && !/ ca /.test(between) && !OTHER_STREET.test(between) ? next : undefined
      const rest = follows ? after.slice(follows.at + follows.words.length) : ''

      const label = (s = '') => s.replace(HEADING_EXTRAS, '').trim()
      const heading = label(page.slice(0, at)) || label(lines[i - 1])
      const headed = CITY_WORDS.find((c) => c.words.trim() === heading)
      // A bare city name after the street may be the next branch's heading, so the heading above wins over it.
      const complete = /^(ca|california|9\d{4}) /.test(rest)
      const elsewhere = !follows && /^ (?:\S+ ){1,4}ca /.test(after)
      const named = headed && !complete && !elsewhere ? headed : follows
      if (named?.name !== city) continue
      const zip = (named === headed ? after.slice(1) : rest).match(/^(?:ca |california )?(9\d{4}) /)?.[1]
      if (zip) return zip
      found = ''
    }
  }
  return found
}

/** Same place: same city and street, ignoring any suite. */
export const placeKey = (l: Pick<Listing, 'city' | 'address'>) =>
  `${l.city}${canonical(l.address.split(',')[0].replace(/\s+(suite|ste|unit|floor|fl|rm|room|#).*$/i, ''))}`.trim()

/** Turns what the AI read into a listing, keeping only what the pages really say. Null when the basics don't check out. */
export function confirmed(d: Details, pages: Page[], cities: readonly string[], now: Date): WebListing | null {
  const official = pages[d.official_page]
  if (!d.found || !official || !/^https?:/.test(official.url) || official.url.length > 2000 || isDirectory(official.url)) return null
  const site = siteOf(official.url)
  const own = pages.filter((p) => siteOf(p.url) === site).map((p) => p.text).join('\n')
  const says = (quote: string, text = own) => passage(text, quote) !== ''

  const city = cityNamed(d.city ?? '')
  const street = d.street.split(',')[0].trim()
  if (!city || !cities.includes(city) || !/^\d+\S* .*\p{L}/u.test(street)) return null
  const zip = zipAt(own, street, city)
  const title = d.title.trim().slice(0, 140)
  if (zip === null || title.length < 3 || !says(title, `${official.title}\n${own}`) || !says(d.offers)) return null

  const number = digits(d.phone)
  const phone = number.length === 10 && hasPhone(own, number) ? `(${number.slice(0, 3)}) ${number.slice(3, 6)}-${number.slice(6)}` : ''
  const second = phone && pages.find((p) => siteOf(p.url) !== site && p.url.length <= 2000 && zipAt(p.text, street, city) !== null && hasPhone(p.text, number))
  const kept = (quote: string, max: number) => {
    const words = passage(own, quote)
    return words.length <= max ? words : ''
  }
  const saysFree = /\bfree\b|\bno (cost|charge|fee)|without charge/i
  const notes = d.what_to_know.map((n) => kept(n, 250)).filter(Boolean)

  return {
    external_id: `web:${squash(`${city} ${street} ${number || title}`)}`,
    type: 'resource',
    title,
    category: d.category,
    city,
    neighborhood: ZIP_NEIGHBORHOODS[zip] ?? '',
    address: `${street}, ${city}, CA ${zip}`.trim(),
    phone,
    cost: kept(d.cost, 60) || "Website doesn't say. Ask before you go",
    eligibility: kept(d.eligibility, 200),
    schedule_text: kept(d.schedule, 300) || 'Hours not found. Check the website or call',
    what_to_know: [...notes, 'Check the website or call before you go.', "These details came from the place's own website."].slice(0, 2),
    tags: [...new Set(d.tags.filter((t) => (STORED_TAGS as readonly string[]).includes(t.tag) && says(t.quote) && (t.tag !== 'Free' || saysFree.test(t.quote))).map((t) => t.tag))],
    source_type: 'scraped',
    source_url: official.url,
    second_source_url: second ? second.url : null,
    last_verified_at: now.toISOString(),
  }
}
