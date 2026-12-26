import { CITIES, type Listing, sfLocalToIso } from './domain.ts'

export type Row = Record<string, string>
export type Provider = {
  number: string
  addresses: { address_purpose: string; address_1: string; telephone_number?: string }[]
}
export type CityEvent = {
  id: string
  event_name: string
  event_description?: string
  event_start_date: string
  start_time?: string
  end_time?: string
  more_info?: string
  fee?: boolean
  site_location_name?: string
  age_group_eligibility_tags?: string
  site_address?: string
  site_phone?: string
  analysis_neighborhood?: string
}
export type Found = Partial<Listing> & { external_id: string }

export function parseCsvLine(line: string) {
  return [...line.replace(/\r$/, '').matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)]
    .map((m) => (m[1] === undefined ? m[2] : m[1].replaceAll('""', '"')))
}

/** The last 10 digits, ignoring any extension. */
export const digits = (s = '') => s.split(/ext|x/i)[0].replace(/\D/g, '').slice(-10)
const streetKey = (s: string) => s.toLowerCase().replace(/[^\w ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ')

/** A registered provider at the same street address with the same phone number. */
export function providerFor(row: Row, providers: Provider[]) {
  const phone = digits(row['Site Telephone Number'])
  if (phone.length !== 10) return undefined
  return providers.find((p) => p.addresses.some((a) =>
    a.address_purpose === 'LOCATION' &&
    streetKey(a.address_1) === streetKey(row['Site Address']) &&
    digits(a.telephone_number) === phone))
}

const ACRONYMS = new Set('AACI AHS CHPY LMC NEMS SF SFCHC UCSF VHC WIC'.split(' '))
const titleCase = (s: string) =>
  s !== s.toUpperCase() ? s : s.replace(/[A-Z][A-Z']*/g, (w) => {
    if (ACRONYMS.has(w)) return w
    const lower = w.toLowerCase()
    return ['of', 'the', 'and', 'for', 'de', 'la'].includes(lower) ? lower : lower[0].toUpperCase() + lower.slice(1)
  }).replace(/^./, (c) => c.toUpperCase())

export const SF_NAMES: Record<string, string> = {
  'Bayview Hunters Point': 'Bayview',
  'South of Market': 'SOMA',
  'Sunset/Parkside': 'Sunset',
  'Inner Sunset': 'Sunset',
}
/** ZIP codes that sit in one of the neighborhoods people can pick. */
export const ZIP_NEIGHBORHOODS: Row = {
  94601: 'Fruitvale', 94603: 'East Oakland', 94609: 'Temescal', 94612: 'Downtown', 94621: 'East Oakland',
  95112: 'Downtown', 95113: 'Downtown', 95116: 'East San Jose', 95121: 'Evergreen', 95122: 'East San Jose',
  95125: 'Willow Glen', 95127: 'Alum Rock', 95132: 'Berryessa', 95133: 'Berryessa', 95148: 'Evergreen',
  94702: 'West Berkeley', 94703: 'South Berkeley', 94704: 'Downtown', 94707: 'North Berkeley',
  94708: 'North Berkeley', 94709: 'North Berkeley', 94710: 'West Berkeley',
}

/** ZIP 94607 covers both West Oakland and Chinatown, on either side of Interstate 980. */
export function zipNeighborhood(zip: string, longitude: number) {
  if (zip !== '94607' || !longitude) return ZIP_NEIGHBORHOODS[zip] ?? ''
  return longitude < -122.276 ? 'West Oakland' : longitude < -122.264 ? 'Chinatown' : ''
}

/** Sites held back until their federal record is corrected. */
const HELD = new Set([
  'BPS-H80-001843', // Indian Health Center WIC, San Jose: area code 406 is Montana; its other sites use 408.
])

/** Null for sites the public can't simply visit, such as mobile units, school clinics and shelters. */
export function healthCenterFrom(row: Row, sfNeighborhood = ''): Found | null {
  const city = CITIES.find((c) => c.toLowerCase() === row['Site City'].toLowerCase())
  const name = titleCase(row['Site Name'])
  if (
    !city || HELD.has(row['BPHC Assigned Number']) || row['Site State Abbreviation'] !== 'CA' || row['Site Status Description'] !== 'Active' ||
    row['Health Center Location Type Description'] !== 'Permanent' ||
    /school/i.test(row['Health Center Service Delivery Site Location Setting Description']) ||
    /school|residence|shelter|navigation|education|admin/i.test(name) ||
    !/^\d/.test(row['Site Address']) || digits(row['Site Telephone Number']).length !== 10
  ) return null
  const zip = row['Site Postal Code'].slice(0, 5)
  return {
    external_id: `hrsa:${row['BPHC Assigned Number']}`,
    type: 'resource',
    title: name.slice(0, 140),
    category: 'Hospitals & Clinics',
    city,
    neighborhood: city === 'San Francisco' ? SF_NAMES[sfNeighborhood] ?? sfNeighborhood : zipNeighborhood(zip, Number(row['Geocoding Artifact Address Primary X Coordinate'])),
    address: `${titleCase(row['Site Address']).slice(0, 150)}, ${city}, CA ${zip}`,
    phone: row['Site Telephone Number'],
    cost: 'Sliding Scale',
    eligibility: "Care even if you can't pay. Call to check who they serve",
    schedule_text: 'Call for hours',
    what_to_know: [`Run by ${titleCase(row['Health Center Name'])}.`, 'Fees depend on your income. Ask about the sliding scale when you call.'],
    source_url: 'https://data.hrsa.gov/data/download?titleFilter=health+center+program+service+delivery',
  }
}

export const plain = (html = '') =>
  html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

function shorten(text: string, max: number) {
  return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

/** The library's "Adults" arrive in the city data as "TAY (Ages 18-24)s". */
const AUDIENCES: [RegExp, string][] = [
  [/Babies/, 'young children'],
  [/Children/, 'children'],
  [/(^|, )Teens/, 'teens'],
  [/TAY/, 'adults'],
  [/Families|Babies/, 'families'],
]

function audience(ages: string) {
  if (ages.includes('All Ages')) return 'All ages'
  const groups = AUDIENCES.filter(([tag]) => tag.test(ages)).map(([, name]) => name)
  return groups.length ? `For ${new Intl.ListFormat('en-US').format(groups)}` : ''
}

export function eventFrom(e: CityEvent): Found | null {
  const title = plain(e.event_name)
  if (title.length < 3 || !e.start_time || !e.site_address || !e.more_info?.startsWith('https://sfpl.org/')) return null
  const day = e.event_start_date.slice(0, 10)
  const ages = e.age_group_eligibility_tags ?? ''
  const young = /Babies/.test(ages)
  const kids = /Children/.test(ages)
  const about = shorten(plain(e.event_description), 280)
  return {
    external_id: `our415:${e.id}`,
    type: 'event',
    title: shorten(title, 140),
    category: /workshop|class|career|job|resume|tutor/i.test(title) ? 'Career & Workshops' : young ? 'Family Support' : 'Libraries & Museums',
    city: 'San Francisco',
    neighborhood: SF_NAMES[e.analysis_neighborhood ?? ''] ?? e.analysis_neighborhood ?? '',
    address: `${e.site_address}, San Francisco, CA`,
    phone: e.site_phone ?? '',
    cost: e.fee ? 'See event page' : 'Free',
    eligibility: audience(ages),
    event_date: sfLocalToIso(`${day}T${e.start_time}`),
    event_end: e.end_time && e.end_time > e.start_time ? sfLocalToIso(`${day}T${e.end_time}`) : null,
    what_to_know: [about || 'See the event page for a description.', `At ${e.site_location_name || 'the library'}. Some events fill up, so check the event page before you go.`],
    tags: [...(e.fee ? [] : ['Free']), ...(young || kids ? ['Family-Friendly'] : [])],
    source_url: 'https://data.sf.gov/Economy-and-Community/Our415-Events-and-Activities/8i3s-ih2a',
  }
}

/** True when the organizer's own page gives the same start time and doesn't call the event off. */
export function pageConfirms(e: CityEvent, html: string) {
  const start = html.match(/<time datetime="([^"/]+)/)?.[1]
  const heading = plain(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1])
  return !!start && !/cancell?ed|postponed/i.test(heading) &&
    Date.parse(start) === Date.parse(eventFrom(e)!.event_date!)
}
