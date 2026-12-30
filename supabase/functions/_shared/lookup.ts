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
  ` ${s.toLowerCase().replace(/['’.]/g, '').replace(/#(?=\d)/g, ' suite ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map((w) => SHORT[w] ?? w).join(' ')} `

const hasPhone = (text: string, phone: string) =>
  (text.match(/\+?1?[\s.-]*\(?\d{3}\)?[\s.\-–]*\d{3}[\s.\-–]*\d{4}(?!\d)/g) ?? []).some((p) => digits(p) === phone)

const CITY_WORDS = CITIES.map((name) => ({ name, words: canonical(name) }))
const OTHER_STREET = / \d+ (?:\S+ ){1,4}(st|ave|blvd|rd|dr|ln|ct|pl|pkwy|hwy|way|ter|sq) /

const HEADING_EXTRAS = /\b(address|location|office|branch|campus|site)\b/g
const UNIT = /^(?:(?:ste|unit|floor|fl|rm|room|apt|bldg|building) \S+ |\d+(?:st|nd|rd|th) (?:floor|fl) )+/
const POSTAL = /^(?:(?:ca|california)(?: (9\d{4}))?|(9\d{4})) /
const ONLY_POSTAL = /^ (?:(?:ca|california)(?: 9\d{4})?|9\d{4})(?: \d{4})?(?: usa)? $/

/** The city a line of an address names. `city` is null for a place outside the Bay Area. */
function cityIn(line: string) {
  const text = ` ${line}`
  const next = CITY_WORDS.map((c) => ({ ...c, at: text.indexOf(c.words) })).filter((c) => c.at >= 0)
    .sort((a, b) => a.at - b.at || b.words.length - a.words.length)[0]
  const before = next ? text.slice(0, next.at + 1) : ''
  if (next && !/ (ca|california) /.test(before) && !OTHER_STREET.test(before)) {
    const postal = text.slice(next.at + next.words.length).match(POSTAL)
    return { city: next.name, complete: !!postal, zip: postal?.[1] ?? postal?.[2] ?? '' }
  }
  return /^(?:\S+ ){1,4}(?:ca|california|[a-z]{2} \d{5}) /.test(line) ? { city: null, complete: true, zip: '' } : undefined
}

/**
 * Finds the street as part of one address in this city, so two branches are never mixed. The city can be on the same
 * line, on the lines below, or in a heading just above. Null when it isn't there, otherwise its ZIP or "".
 */
function zipAt(text: string, street: string, city: string) {
  const wanted = canonical(street)
  // Joins an address broken mid-street, or before its state or ZIP, back into one line.
  const lines = text.split('\n').map((line) => canonical(line)).filter((line) => line.trim()).reduce<string[]>((all, line) => {
    const last = all.at(-1)
    const joined = last && last + line.slice(1)
    if (joined && (ONLY_POSTAL.test(line) || (joined.includes(wanted) && !last.includes(wanted) && !line.includes(wanted)))) all[all.length - 1] = joined
    else all.push(line)
    return all
  }, [])
  const label = (s = '') => s.replace(HEADING_EXTRAS, '').trim()
  let found: string | null = null
  for (const [i, line] of lines.entries()) {
    for (let at = line.indexOf(wanted); at >= 0; at = line.indexOf(wanted, at + 1)) {
      const tail = line.slice(at + wanted.length, at + wanted.length + 80).replace(UNIT, '')
      let below = lines.slice(i + 1, i + 4).map((l) => l.slice(1).replace(UNIT, '')).filter(Boolean)
      const nextPlace = below.findIndex((l) => (/^\d/.test(l) && !POSTAL.test(l)) || OTHER_STREET.test(` ${l}`))
      if (nextPlace >= 0) below = below.slice(0, nextPlace)

      const under = below.map(cityIn)
      const first = under.find(Boolean)
      const heading = label(line.slice(0, at)) || label(lines[i - 1])
      const headed = CITY_WORDS.find((c) => c.words.trim() === heading)
      // Under a heading, a lone city name further down starts the next branch. Right below the street it could be either.
      const address = cityIn(tail) ??
        (headed && !first?.complete ? !under[0] && { city: headed.name, zip: '' } : first)
      if (!address || address.city !== city) continue
      const postal = tail.match(POSTAL) ?? below[0]?.match(POSTAL)
      const zip = address.zip || postal?.[1] || postal?.[2]
      if (zip) return zip
      found = ''
    }
  }
  return found
}

/** Same place: same city and street, ignoring any suite. */
export const placeKey = (l: Pick<Listing, 'city' | 'address'>) =>
  `${l.city}${canonical(l.address.split(',')[0].replace(/\s+(suite|ste|unit|floor|fl|rm|room|#).*$/i, ''))}`.trim()

/** A tag is kept only when its quote says so in words like these, because the AI can attach a real quote to the wrong tag. */
const TAG_WORDS: Record<(typeof STORED_TAGS)[number], RegExp> = {
  Free: /\bfree\b|\bno (cost|charge|fee)|without charge/i,
  'Walk-Ins Welcome': /^(?!.*\b(no|not|without) (accept(ing)? |taking )?(walk|drop)[- ]?ins?\b).*(\b(walk|drop)[- ]?ins?\b|\bno appointments?\b|\bappointments? (is |are )?not (needed|required|necessary)|\bwithout an appointment)/i,
  'Family-Friendly': /\b(famil(y|ies)|kids?|child(ren)?|all ages)\b/i,
  'Transit Accessible': /\b(transit|bart|muni|caltrain|bus(es)?|light rail|ferry)\b/i,
  'No ID Needed': /\bno (\S+ ){0,3}(id|identification)( is)? (needed|required|necessary)|\b(id|identification) (is |are )?not (needed|required|necessary)|(\bnot|n['’]t) (need|require|ask for|have to show) (\S+ ){0,3}(id|identification)\b|\b(you|anyone|everyone|people|families) (can|may) (still |also )?(receive|get|pick up|access|use|visit|come|enter|shop|eat|stay|be (seen|served|helped)) ((?!(no|not|turned|denied|refused)\b)[\w'’-]+ ){0,5}without (\S+ ){0,2}(id|identification)\b/i,
  'LGBTQ+ Friendly': /\b(lgbt\S*|queer|gay|lesbian|bisexual|trans(gender)?)\b/i,
  'Black-Owned': /\b(black|african[- ]american)[- ]owned\b/i,
  'Culturally Welcoming': /\b(cultur\w*|languages?|multilingual|bilingual|immigrants?|refugees?)\b/i,
}

/** Turns what the AI read into a listing, keeping only what the pages really say. Null when the basics don't check out. */
export function confirmed(d: Details, pages: Page[], cities: readonly string[], now: Date): WebListing | null {
  const official = pages[d.official_page]
  if (!d.found || !official || !/^https?:/.test(official.url) || official.url.length > 2000 || isDirectory(official.url)) return null
  const site = siteOf(official.url)
  // Each page is read alone, so the end of one never joins the start of the next.
  const own = pages.filter((p) => siteOf(p.url) === site).map((p) => p.text)
  const quoted = (quote: string, texts = own) => texts.map((t) => passage(t, quote)).find(Boolean) ?? ''

  const city = cityNamed(d.city ?? '')
  const street = d.street.split(',')[0].trim()
  if (!city || !cities.includes(city) || !/^\d+\S* .*\p{L}/u.test(street)) return null
  const zips = own.map((t) => zipAt(t, street, city)).filter((z) => z !== null)
  const title = d.title.trim().slice(0, 140)
  if (!zips.length || title.length < 3 || !quoted(title, [official.title, ...own]) || !quoted(d.offers)) return null
  const zip = zips.find(Boolean) ?? ''

  const number = digits(d.phone)
  const phone = number.length === 10 && own.some((t) => hasPhone(t, number)) ? `(${number.slice(0, 3)}) ${number.slice(3, 6)}-${number.slice(6)}` : ''
  const second = phone && pages.find((p) => siteOf(p.url) !== site && p.url.length <= 2000 && zipAt(p.text, street, city) !== null && hasPhone(p.text, number))
  const kept = (quote: string, max: number) => {
    const words = quoted(quote)
    return words.length <= max ? words : ''
  }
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
    tags: STORED_TAGS.filter((tag) => d.tags.some((t) => t.tag === tag && TAG_WORDS[tag].test(quoted(t.quote)))),
    source_type: 'scraped',
    source_url: official.url,
    second_source_url: second ? second.url : null,
    last_verified_at: now.toISOString(),
  }
}
