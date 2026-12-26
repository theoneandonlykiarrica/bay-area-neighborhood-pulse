import { describe, expect, it } from 'vitest'
import {
  CATEGORIES, cleanArea, CITIES, citiesIn, cityNamed, isExpired, isOpenNow, isThisWeekend, isToday, keywordScores, keywordsOf, type Listing, matchesFilters, namedLike, sfLocalToIso, sfTimeExists,
} from '../../supabase/functions/_shared/domain.ts'
import { calendarFile, eventWhen, freshness, fullAddress, phoneLink, shortAddress } from './format.ts'
import citiesSql from '../../supabase/migrations/20261226150000_whole_bay_area.sql?raw'
import { GROUPS } from './groups.ts'

const base: Listing = {
  id: '1', type: 'resource', title: 'Mission Pantry', category: 'Food & Essentials', city: 'San Francisco', neighborhood: 'Mission',
  address: '', phone: '', transit_note: '', cost: 'Free', eligibility: 'Open to all', schedule_text: '', hours: null, event_date: null, event_end: null,
  what_to_know: ['No ID', 'Bring a bag'], tags: ['Free'], source_type: 'community_submitted', source_url: null, second_source_url: null,
  last_verified_at: '2026-12-24T20:00:00Z', flag_count: 0, created_at: '2026-12-01T20:00:00Z',
}
const at = (local: string) => new Date(sfLocalToIso(local))

describe('San Francisco time', () => {
  it('converts wall time in winter and summer', () => {
    expect(sfLocalToIso('2026-12-24T18:00')).toBe('2026-12-25T02:00:00.000Z')
    expect(sfLocalToIso('2026-07-01T18:00')).toBe('2026-07-02T01:00:00.000Z')
  })
  it('spots times skipped by the spring clock change', () => {
    expect(sfTimeExists('2027-03-14T01:59')).toBe(true)
    expect(sfTimeExists('2027-03-14T02:30')).toBe(false)
    expect(sfTimeExists('2027-03-14T03:00')).toBe(true)
  })
  it('uses the San Francisco day for today and the weekend', () => {
    const thursday = at('2026-12-24T17:30')
    expect(isToday(sfLocalToIso('2026-12-24T23:00'), null, thursday)).toBe(true)
    expect(isThisWeekend(sfLocalToIso('2026-12-26T00:30'), null, thursday)).toBe(true)
    expect(isThisWeekend(sfLocalToIso('2026-12-27T23:30'), null, thursday)).toBe(true)
    expect(isThisWeekend(sfLocalToIso('2026-12-28T00:30'), null, thursday)).toBe(false)
    expect(isThisWeekend(sfLocalToIso('2026-12-26T10:00'), null, at('2026-12-27T09:00'))).toBe(true)
  })
})

it('counts every day an event covers', () => {
  const [start, end] = [sfLocalToIso('2026-12-23T10:00'), sfLocalToIso('2026-12-26T00:00')]
  expect(isToday(start, end, at('2026-12-24T09:00'))).toBe(true)
  expect(isToday(start, end, at('2026-12-26T09:00'))).toBe(false)
  expect(isThisWeekend(start, end, at('2026-12-24T09:00'))).toBe(false)
  expect(isThisWeekend(start, sfLocalToIso('2026-12-29T10:00'), at('2026-12-24T09:00'))).toBe(true)
})

describe('open now', () => {
  const l = { ...base, hours: [{ days: [4], open: '09:00', close: '17:00' }] }
  it('follows opening hours, not a stored tag', () => {
    expect(isOpenNow(l, at('2026-12-24T16:59'))).toBe(true)
    expect(isOpenNow({ ...l, tags: ['Open Now'] }, at('2026-12-24T17:00'))).toBe(false)
  })
  it('handles hours that run past midnight', () => {
    const late = { ...base, hours: [{ days: [4], open: '20:00', close: '02:00' }] }
    expect(isOpenNow(late, at('2026-12-25T01:00'))).toBe(true)
    expect(isOpenNow(late, at('2026-12-24T01:00'))).toBe(false)
  })
})

it('keeps a running event and drops an ended one', () => {
  const e = { ...base, type: 'event' as const, event_date: sfLocalToIso('2026-12-24T10:00'), event_end: sfLocalToIso('2026-12-24T12:00') }
  expect(isExpired(e, at('2026-12-24T11:00'))).toBe(false)
  expect(isExpired(e, at('2026-12-24T12:01'))).toBe(true)
})

it('combines neighborhood and tag filters', () => {
  expect(matchesFilters(base, { city: 'San Francisco', neighborhood: 'Mission', tags: ['Free'] })).toBe(true)
  expect(matchesFilters(base, { city: 'San Francisco', neighborhood: 'Sunset', tags: ['Free'] })).toBe(false)
  expect(matchesFilters(base, { city: null, neighborhood: null, tags: ['Family-Friendly'] })).toBe(false)
  expect(matchesFilters(base, { city: 'Oakland', neighborhood: null, tags: [] })).toBe(false)
  expect(matchesFilters(base, { city: 'San Francisco County', neighborhood: null, tags: [] })).toBe(true)
  expect(matchesFilters(base, { city: 'Marin County', neighborhood: null, tags: [] })).toBe(false)
  expect(citiesIn('Napa County')).toContain('St. Helena')
  expect(citiesIn('Alameda')).toEqual(['Alameda'])
  expect(citiesIn('Los Angeles')).toEqual([])
  expect(cityNamed('Saint Helena')).toBe('St. Helena')
  expect(CITIES).toHaveLength(101)
  expect(new Set(CITIES).size).toBe(101)
  expect(cleanArea('Oakland', 'Mission')).toEqual({ city: 'Oakland', neighborhood: null })
})

it('scores keyword matches and ignores filler words', () => {
  expect(keywordsOf('I need a food pantry')).toEqual(['food', 'pantry'])
  expect(keywordScores([base], ['pantry'])[0]).toBeGreaterThan(keywordScores([base], ['workshop'])[0])
})

it('spots places named for the search', () => {
  const bank = { ...base, title: 'Alameda County Community Food Bank' }
  expect(namedLike(bank, keywordsOf('food banks near me'))).toBe(true)
  expect(namedLike(bank, keywordsOf('food stamps'))).toBe(false)
  expect(namedLike(bank, keywordsOf('near me'))).toBe(false)
})

it('matches the start of words and lets rare words count for more', () => {
  const titled = (title: string) => ({ ...base, title })
  const [rental, brentwood] = keywordScores([titled('Rental Help Desk'), titled('Brentwood Library')], ['rent'])
  expect(rental).toBeGreaterThan(0)
  expect(brentwood).toBe(0)

  const hyphenated = [{ ...base, eligibility: 'Low-income families', what_to_know: ['Free Wi-Fi', 'Quiet'] as [string, string] }]
  for (const word of ['income', 'low-income', 'wifi', 'wi-fi']) expect(keywordScores(hyphenated, [word])[0]).toBeGreaterThan(0)

  const centers = Array.from({ length: 20 }, (_, i) => titled(`Health Center ${i}`))
  const [shelter, center] = keywordScores([titled('Night Shelter'), ...centers], ['shelter', 'center'])
  expect(shelter).toBeGreaterThan(center)
  expect(keywordScores([titled('Night Shelter'), titled('Food Bank')], ['shelter'], ['bank'])).toSatisfy(([own, extra]: number[]) => own > extra)
})

it('says Added until a neighbor confirms the listing', () => {
  const now = at('2026-12-27T12:00')
  expect(freshness(base, now).label).toBe('Verified 3 days ago')
  expect(freshness({ ...base, created_at: base.last_verified_at }, now).label).toBe('Added 3 days ago')
})

it('shows the end date of multi-day events only', () => {
  const when = (end: string) => eventWhen({ ...base, type: 'event', event_date: sfLocalToIso('2026-12-25T21:00'), event_end: sfLocalToIso(end) })
  expect(when('2026-12-26T01:00')).toBe('Friday, Dec 25, 9 PM–1 AM')
  expect(when('2026-12-27T16:00')).toBe('Friday, Dec 25, 9 PM – Sunday, Dec 27, 4 PM')
})

it('escapes calendar text', () => {
  const ics = calendarFile({ ...base, type: 'event', title: 'Soup, bread; more', event_date: sfLocalToIso('2026-12-24T18:00') })
  expect(ics).toContain('DESCRIPTION:Open to all\\nNo ID\\nBring a bag')
  expect(ics).toContain('SUMMARY:Soup\\, bread\\; more')
  expect(ics).toContain('DTSTART:20261225T020000Z')
})

it('formats phone numbers and addresses for cards', () => {
  expect(phoneLink('+1 415.555.0101 x12')).toEqual({ label: '(415) 555-0101 ext. 12', href: 'tel:+14155550101;ext=12' })
  expect(phoneLink('+47 22 00 00 00')).toEqual({ label: '+47 22 00 00 00', href: 'tel:+4722000000' })
  expect(phoneLink('415-555-0101 ext. 12')).toEqual(phoneLink('415-555-0101 x12'))
  expect(phoneLink('311')).toEqual({ label: '311', href: 'tel:311' })
  expect(shortAddress({ ...base, address: '2900 16th St, San Francisco, CA 94103' })).toBe('2900 16th St, Mission, San Francisco')
  expect(shortAddress({ ...base, city: 'Oakland', neighborhood: '', address: '1 San Francisco St' })).toBe('1 San Francisco St, Oakland')
  const noComma = { ...base, city: 'Oakland', neighborhood: '', address: '10 Main St Oakland, CA 94601' }
  expect(fullAddress(noComma)).toBe(noComma.address)
  expect(shortAddress(noComma)).toBe('10 Main St, Oakland')
  for (const tail of ['Oakland, California 94601', 'Oakland 94601', 'Oakland, CA']) {
    const l = { ...noComma, address: `10 Main St, ${tail}` }
    expect(fullAddress(l)).toBe(l.address)
    expect(shortAddress(l)).toBe('10 Main St, Oakland')
  }
  expect(fullAddress(base)).toBe('Mission, San Francisco, CA')
})

describe('category buttons', () => {
  it('put every category under exactly one button', () => {
    expect(GROUPS.flatMap((g) => g.categories).sort()).toEqual([...CATEGORIES].sort())
  })
})

it('accepts the same cities in the app and the database', () => {
  expect([...citiesSql.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()).toEqual([...CITIES].sort())
})
