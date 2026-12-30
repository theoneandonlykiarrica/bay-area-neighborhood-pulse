import { expect, it } from 'vitest'
import { CITIES } from '../../supabase/functions/_shared/domain.ts'
import { confirmed, type Details, type Page, placeKey } from '../../supabase/functions/_shared/lookup.ts'

const now = new Date('2026-12-28T20:00:00Z')
const pages: Page[] = [
  { url: 'https://www.example.org/diapers', title: 'Diaper Program | Roots Center', text: 'Free diapers for Alameda County families. No appointment needed. Mon to Fri 9am to 5pm. 100 North Main Street, Oakland, CA 94612. Call (510) 555-0100.' },
  { url: 'https://211alamedacounty.org/roots', title: 'Roots Center', text: 'Roots Center, 100 N. Main St, Oakland. 510.555.0100' },
]
const details: Details = {
  found: true, official_page: 0, title: 'Roots Center', category: 'Family Support', city: 'Oakland', street: '100 N Main St', phone: '510-555-0100',
  offers: 'Free diapers', cost: 'free diapers', eligibility: 'Alameda County families',
  schedule: 'mon to fri, 9am to 5pm', what_to_know: ['No appointment needed'],
  tags: [{ tag: 'Free', quote: 'Free diapers' }, { tag: 'Black-Owned', quote: 'Black-owned' }],
}
const check = (change: Partial<Details> = {}, on = pages) => confirmed({ ...details, ...change }, on, CITIES, now)

it('keeps details the website confirms and notes a second source', () => {
  expect(check()).toMatchObject({
    title: 'Roots Center', address: '100 N Main St, Oakland, CA 94612', phone: '(510) 555-0100', cost: 'Free diapers', schedule_text: 'Mon to Fri 9am to 5pm', tags: ['Free'],
    source_type: 'scraped', source_url: pages[0].url, second_source_url: pages[1].url,
  })
  expect(check()!.what_to_know).toHaveLength(2)
})

it('drops a place when its name, address, city or service is not on its own website', () => {
  expect(check({ street: '1100 N Main St' })).toBeNull()
  expect(check({ street: '100 N Main Ave' })).toBeNull()
  expect(check({ street: 'P.O. Box 100' })).toBeNull()
  expect(check({ city: 'Berkeley' })).toBeNull()
  expect(check({ title: 'Branches Center' })).toBeNull()
  expect(check({ offers: 'free car seats' })).toBeNull()
  expect(check({ offers: '' })).toBeNull()
  expect(check({ found: false })).toBeNull()
  expect(confirmed(details, pages, ['Berkeley'], now)).toBeNull()
})

it('never mixes the addresses of two branches', () => {
  const branches = (text: string) => [{ ...pages[0], text: `Free diapers. ${text}` }]
  const both = branches('100 Main St, Berkeley, CA 94704. 200 Oak St, Oakland, CA 94612.')
  expect(check({ street: '100 Main St' }, both)).toBeNull()
  expect(check({ street: '100 Main St', city: 'Berkeley' }, both)!.address).toBe('100 Main St, Berkeley, CA 94704')
  expect(check({ street: '200 Oak St' }, both)!.address).toBe('200 Oak St, Oakland, CA 94612')
  expect(check({ street: '100 Main St' }, branches('100 Main St, Sacramento. 200 Oak St, Oakland.'))).toBeNull()
  expect(check({ street: '100 Main St', city: 'San Francisco' }, branches('100 Main St, South San Francisco, CA 94080'))).toBeNull()
  expect(check({ street: '100 Main St' }, branches('100 Main St, Suite 4, Oakland, CA'))!.address).toBe('100 Main St, Oakland, CA')
})

it('accepts a city given as a heading above the street', () => {
  const headed = [{ ...pages[0], text: 'Free diapers.\n## Oakland\n\n100 Main St\n(510) 555-0100\n## Berkeley Office\nAddress: 200 Oak St, 94704\nHayward: 300 Elm St' }]
  expect(check({ street: '100 Main St' }, headed)!.address).toBe('100 Main St, Oakland, CA')
  expect(check({ street: '200 Oak St', city: 'Berkeley' }, headed)!.address).toBe('200 Oak St, Berkeley, CA 94704')
  expect(check({ street: '300 Elm St', city: 'Hayward' }, headed)!.address).toBe('300 Elm St, Hayward, CA')
  expect(check({ street: '100 Main St', city: 'Berkeley' }, headed)).toBeNull()
  expect(check({ street: '200 Oak St' }, headed)).toBeNull()
  const under = (text: string) => check({ street: '100 Main St' }, [{ ...pages[0], text: `Free diapers.\nOakland\n${text}` }])
  expect(under('100 Main St\nBerkeley, CA 94704')).toBeNull()
  expect(under('100 Main St, Berkeley')).toBeNull()
  expect(under('100 Main St\nBerkeley')).toBeNull()
  for (const away of ['Sacramento, CA 95814', 'Sacramento, California', 'Portland, OR 97201']) {
    expect(under(`100 Main St, ${away}`)).toBeNull()
    expect(under(`100 Main St\n${away}`)).toBeNull()
  }
  for (const unit of [', Suite 200', ' #200', ', 2nd Floor', '\nSuite 200']) {
    expect(under(`100 Main St${unit}, CA 94612`)!.address).toBe('100 Main St, Oakland, CA 94612')
    expect(under(`100 Main St${unit}\n94612`)!.address).toBe('100 Main St, Oakland, CA 94612')
    expect(under(`100 Main St${unit}\nBerkeley, CA 94704`)).toBeNull()
  }
})

it('reads an address broken over several lines', () => {
  const at = (text: string, change: Partial<Details> = {}) => check({ street: '100 Main St', ...change }, [{ ...pages[0], text: `Free diapers.\n${text}` }])
  for (const text of ['100 Main St\nOakland\nCA 94612', '100 Main St\nOakland,\nCA\n94612', '100 Main\nStreet\nOakland, CA 94612', '100\nMain St, Oakland\n94612-1234', '100 Main St\nSuite 200\nOakland\nCalifornia 94612']) {
    expect(at(text)!.address).toBe('100 Main St, Oakland, CA 94612')
  }
  const two = '100 Main St\nBerkeley\nCA 94704\nOakland, CA 94612'
  expect(at(two)).toBeNull()
  expect(at(two, { city: 'Berkeley' })!.address).toBe('100 Main St, Berkeley, CA 94704')
  expect(at('100 Main St\nBerkeley\nOakland, CA 94612')).toBeNull()
})

it('never joins the end of one page to the start of the next', () => {
  const split = [{ ...pages[0], text: 'Free diapers\nOakland' }, { ...pages[0], url: 'https://example.org/b', text: '100 Main St\nMon to Fri' }]
  expect(check({ street: '100 Main St' }, split)).toBeNull()
  const whole = [{ ...pages[0] }, { ...pages[0], url: 'https://example.org/b', text: 'Saturday 9am' }]
  expect(check({ schedule: '(510) 555-0100. Saturday 9am' }, whole)!.schedule_text).toMatch(/not found/)
})

it('never treats a directory or a missing page as the official website', () => {
  expect(check({ official_page: 1 })).toBeNull()
  expect(check({ official_page: 9 })).toBeNull()
  expect(check({}, [{ ...pages[0], url: 'https://m.yelp.com/biz/roots' }])).toBeNull()
})

it('leaves out details the website does not say', () => {
  expect(check({ phone: '510-555-0199' })).toMatchObject({ phone: '', second_source_url: null })
  expect(check({ cost: 'always free of charge' })!.cost).toMatch(/doesn't say/)
  expect(check({ schedule: 'Mon to Fri 9am to 8pm' })!.schedule_text).toMatch(/not found/)
  expect(check({ schedule: 'Fri 9am to 5' })!.schedule_text).toMatch(/not found/)
  expect(check({ eligibility: 'Everyone' })!.eligibility).toBe('')
})

it('keeps a sign that changes what a number means', () => {
  const adults = [{ ...pages[0], text: `${pages[0].text} Ages 18+ only. Open to ages 21+` }]
  expect(check({ eligibility: 'Ages 18' }, adults)!.eligibility).toBe('Ages 18+')
  expect(check({ eligibility: 'open to ages 21+' }, adults)!.eligibility).toBe('Open to ages 21+')
})

it('counts a second source only when it is another site with the same address and phone', () => {
  expect(check({}, [pages[0], { ...pages[0], url: 'https://example.org/contact' }])!.second_source_url).toBeNull()
  expect(check({}, [pages[0], { ...pages[1], text: '100 N Main St, Oakland. 510-555-0142' }])!.second_source_url).toBeNull()
})

it('recognizes the same address written differently', () => {
  expect(placeKey({ city: 'Oakland', address: '100 North Main Street, Suite 4, Oakland, CA' })).toBe(placeKey({ city: 'Oakland', address: '100 N. Main St Ste 4, Oakland' }))
  expect(placeKey({ city: 'Oakland', address: '100 Main St' })).not.toBe(placeKey({ city: 'Berkeley', address: '100 Main St' }))
})

it('keeps a tag only when its quote says so', () => {
  const tagged = (tag: string, quote: string) => check({ tags: [{ tag, quote }] }, [{ ...pages[0], text: `${pages[0].text}\n${quote}` }])!.tags
  for (const [tag, quote] of [
    ['No ID Needed', 'No photo ID required'], ['No ID Needed', 'You do not need an ID'], ['No ID Needed', 'You can receive diapers without an ID'],
    ['Walk-Ins Welcome', 'Drop-in hours daily'],
    ['Walk-Ins Welcome', 'No appointment needed'], ['Transit Accessible', 'Steps from 12th St. BART'], ['Black-Owned', 'A Black-owned bookstore'],
  ]) expect(tagged(tag, quote)).toEqual([tag])
  for (const [tag, quote] of [
    ['No ID Needed', 'open to the entire community'], ['No ID Needed', 'Photo ID required'], ['No ID Needed', 'We cannot serve you without an ID'],
    ['No ID Needed', 'You will be turned away without photo ID'], ['No ID Needed', 'Applicants without an ID will be turned away'],
    ['No ID Needed', 'You may be refused without an ID'], ['No ID Needed', 'You can get turned away without an ID'], ['No ID Needed', 'No one can get food without an ID'],
    ['Walk-Ins Welcome', 'No walk-ins'],
    ['Walk-Ins Welcome', 'please visit our office or call'], ['Black-Owned', 'Serving the Black community'], ['Transit Accessible', 'Free parking'],
  ]) expect(tagged(tag, quote)).toEqual([])
})
