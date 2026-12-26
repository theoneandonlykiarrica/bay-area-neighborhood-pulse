import { citiesIn, cityNamed } from './domain.ts'
import { digits, type Found, plain, type Row, SF_NAMES, ZIP_NEIGHBORHOODS, zipNeighborhood } from './sources.ts'

export type School = Row & { LATCOD: string; LONCOD: string }
export type Park = {
  property_id: string
  property_name: string
  propertytype: string
  ownership?: string
  address?: string
  city?: string
  zipcode?: string
  analysis_neighborhood?: string
}
export type Branch = { NAME: string; FULLADDR: string; PHONE: string }

const grade = (g: string) => (g === 'KG' ? 'K' : String(Number(g)))

/** Null for closed schools and programs families can't enroll in directly. */
export function schoolFrom(s: School, sfNeighborhood = ''): Found | null {
  const city = cityNamed(s.LCITY)
  if (
    // Some mailing addresses use a city in the next county, which would put the school under the wrong county.
    !city || !citiesIn(s.NMCNTY).includes(city) || !['Open', 'New'].includes(s.SY_STATUS_TEXT) || s.SCHOOL_TYPE_TEXT === 'Special Education School' ||
    /independent study|home and hospital|court|sheriff|special ed|young adult|virtual|online/i.test(s.SCH_NAME) ||
    !/^\d/.test(s.LSTREET1) || digits(s.PHONE).length !== 10
  ) return null
  const graded = /^(KG|\d\d)$/
  const grades = graded.test(s.GSLO) && graded.test(s.GSHI)
    ? s.GSLO === s.GSHI ? `Grade ${grade(s.GSLO)}. ` : `Grades ${grade(s.GSLO)} to ${grade(s.GSHI)}. `
    : ''
  return {
    external_id: `nces:${s.NCESSCH}`,
    type: 'resource',
    title: s.SCH_NAME.slice(0, 140),
    category: 'Schools & Youth',
    city,
    neighborhood: city === 'San Francisco' ? SF_NAMES[sfNeighborhood] ?? sfNeighborhood : zipNeighborhood(s.LZIP, Number(s.LONCOD)),
    address: `${s.LSTREET1.trim()}, ${city}, CA ${s.LZIP}`,
    phone: s.PHONE,
    cost: 'No tuition',
    eligibility: `${grades}Call to ask about enrolling`,
    schedule_text: 'Call for hours',
    what_to_know: [
      `${s.CHARTER_TEXT === 'Yes' ? 'Public charter school' : 'Public school'} run by ${s.LEA_NAME}.`,
      `Listed in the ${s.SURVYEAR} federal school directory. Call to confirm before you visit.`,
    ],
    source_url: 'https://nces.ed.gov/ccd/schoolsearch/',
  }
}

const PARK_TYPES = ['Neighborhood Park or Playground', 'Mini Park', 'Regional Park', 'Community Garden', 'Civic Plaza or Square']
const FEATURES: [RegExp, string][] = [
  [/^Children'?s Play Area/, 'playground'],
  [/^Restroom/, 'restrooms'],
  [/^Picnic Area/, 'picnic area'],
  [/^Dog Play Area/, 'dog play area'],
  [/^Basketball/, 'basketball'],
  [/^Tennis/, 'tennis'],
  [/Pickleball/, 'pickleball'],
  [/^(Ball|Soccer) Field/, 'sports field'],
  [/Pool$/, 'swimming pool'],
  [/^Skatepark/, 'skatepark'],
  [/^Rec Center/, 'recreation center'],
]

/** The city splits Golden Gate Park into numbered sections. */
export const parkName = (p: Park) => p.property_name.replace(/ - Section \d+$/, '')

/** Takes the facilities of every section of the park. */
export function parkFrom(p: Park, facilities: string[]): Found | null {
  if (
    !PARK_TYPES.includes(p.propertytype) || p.ownership !== 'Recreation & Park' || p.city !== 'San Francisco' ||
    !/^\d/.test(p.address ?? '') || /carbarn|library/i.test(p.property_name)
  ) return null
  if (/ - Section (?!1$)\d+$/.test(p.property_name)) return null
  const has = FEATURES.filter(([kind]) => facilities.some((f) => kind.test(f))).map(([, name]) => name)
  const area = p.analysis_neighborhood?.split(',')[0] ?? ''
  return {
    external_id: `sfparks:${p.property_id}`,
    type: 'resource',
    title: parkName(p),
    category: 'Parks & Outdoors',
    city: 'San Francisco',
    neighborhood: SF_NAMES[area] ?? area,
    address: `${p.address}, San Francisco, CA${p.zipcode ? ` ${p.zipcode}` : ''}`,
    cost: 'Public park',
    eligibility: '',
    schedule_text: 'Check posted hours',
    what_to_know: [
      has.length ? `City records list: ${has.join(', ')}.${parkName(p) === p.property_name ? '' : ' These are spread across a large park, so look up the exact spot before you go.'}` : `Listed by the city as a ${p.propertytype.toLowerCase()}.`,
      'Run by San Francisco Recreation and Parks. Some features may need a reservation or fee.',
    ],
    tags: has.includes('playground') ? ['Family-Friendly'] : [],
    source_url: 'https://data.sf.gov/d/gtr9-ntp6',
  }
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Mon 2 PM – 6 PM; Tue–Thu 10 AM – 7 PM; Sun closed" */
export function weekText(hours: string[]) {
  const runs: { from: number; to: number; text: string }[] = []
  hours.forEach((text, i) => {
    const last = runs.at(-1)
    if (last?.text === text) last.to = i
    else runs.push({ from: i, to: i, text })
  })
  return runs.map((r) => `${DAYS[r.from]}${r.to > r.from ? `–${DAYS[r.to]}` : ''} ${r.text === 'Closed' ? 'closed' : r.text}`).join('; ')
}

/** Reads the library's own hours page, then looks for the city record with the same phone and house number. */
export function branchesFrom(html: string, city: Branch[]) {
  const found: (Found & { second_source_url: string | null })[] = []
  for (const [, row] of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const slug = row.match(/<a href="\/([a-z0-9-]+)"[^>]*>([^<]+)<\/a>/)
    const address = plain(row.match(/>([^<>]*, San Jos[eé], CA \d{5})\s*</)?.[1])
    const phone = row.match(/href="tel:(?:1-)?([\d-]+)"/)?.[1] ?? ''
    const hours = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => plain(m[1]))
    if (!slug || !/^\d/.test(address) || digits(phone).length !== 10 || hours.length !== 7 || !hours.every((h) => /^(Closed|\d.*[AP]M)$/.test(h))) continue
    const listed = city.some((b) => digits(b.PHONE) === digits(phone) && b.FULLADDR.split(' ')[0] === address.split(' ')[0])
    found.push({
      external_id: `sjpl:${slug[1]}`,
      type: 'resource',
      title: plain(slug[2]),
      category: 'Libraries & Museums',
      city: 'San Jose',
      neighborhood: ZIP_NEIGHBORHOODS[address.slice(-5)] ?? '',
      address,
      phone,
      cost: 'Free',
      eligibility: 'Open to all',
      schedule_text: weekText(hours),
      what_to_know: ['These are regular hours. Libraries close on some holidays, so check first.', 'Free indoor Wi-Fi. Run by San José Public Library.'],
      tags: ['Free', 'Family-Friendly'],
      source_url: `https://www.sjpl.org/${slug[1]}/`,
      second_source_url: listed ? 'https://data.sanjoseca.gov/dataset/library' : null,
    })
  }
  return found
}

export const LEGAL_OFFICES = [
  { id: '80527000', city: 'Oakland', county: 'Alameda', page: 'https://baylegal.org/resources/alameda-county-office/' },
  { id: '80527004', city: 'San Francisco', county: 'San Francisco', page: 'https://baylegal.org/resources/san-francisco-county-office/' },
  { id: '80527003', city: 'San Jose', county: 'Santa Clara', page: 'https://baylegal.org/resources/santa-clara-county-office/' },
]

/** Null unless the office's own page gives the same address as the federal grantee list. */
export function legalOfficeFrom(office: (typeof LEGAL_OFFICES)[number], record: Row | undefined, html: string): Found | null {
  const text = plain(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''))
  const address = text.match(/Address ?: ?(.{5,100}?, CA \d{5})/)?.[1]
  const phone = text.match(/Telephone ?: ?(\(\d{3}\) \d{3}-\d{4})/)?.[1]
  const hours = text.match(/Office Hours ?: ?(.*?[ap]m (?:–|-|—) (?:noon|\d+[ap]m) and .*?[ap]m (?:–|-|—) \d+[ap]m|.{0,70}?and \d+[ap]m ?[–—-] ?\d+[ap]m)/)?.[1]
  if (!record || !address || !phone || address.split(' ')[0] !== record.address.split(' ')[0] || address.slice(-5) !== record.ZIP) return null
  return {
    external_id: `lsc:${office.id}`,
    type: 'resource',
    title: `Bay Area Legal Aid, ${office.county} County`,
    category: 'Legal Aid & Attorneys',
    city: office.city,
    neighborhood: ZIP_NEIGHBORHOODS[record.ZIP] ?? '',
    address,
    phone,
    cost: 'Free',
    eligibility: 'For people with low incomes. Call to check if you qualify',
    schedule_text: hours && hours.length <= 100 ? hours : 'Call for hours',
    what_to_know: ['Call before you go. For legal help, start with the Legal Advice Line: 800-551-5554.', 'Lawyers help with civil problems such as housing and public benefits.'],
    tags: ['Free'],
    source_url: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
    second_source_url: office.page,
  }
}
