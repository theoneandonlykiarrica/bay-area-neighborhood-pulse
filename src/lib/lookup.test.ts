import { expect, it } from 'vitest'
import { CITIES } from '../../supabase/functions/_shared/domain.ts'
import { confirmed, type Details, type Page, placeKey } from '../../supabase/functions/_shared/lookup.ts'

const now = new Date('2026-12-28T20:00:00Z')
const pages: Page[] = [
  { url: 'https://www.example.org/diapers', title: 'Diaper Program | Roots Center', text: 'Free diapers for Alameda County families. No appointment needed. Mon to Fri 9am to 5pm. 100 North Main Street, Oakland, CA 94612. Call (510) 555-0100.' },
  { url: 'https://211alamedacounty.org/roots', title: 'Roots Center', text: 'Roots Center, 100 N. Main St, Oakland. 510.555.0100' },
]
const quote = (value: string, q: string) => ({ value, quote: q })
const details: Details = {
  found: true, official_page: 0, title: 'Roots Center', category: 'Family Support', city: 'Oakland', street: '100 N Main St', zip: '94612', phone: '510-555-0100',
  offers: 'Free diapers', cost: quote('Free', 'Free diapers'), eligibility: quote('Alameda County families', 'Alameda County families'),
  schedule: quote('Mon–Fri, 9 AM–5 PM', 'Mon to Fri 9am to 5pm'), what_to_know: [quote("You don't need an appointment.", 'No appointment needed')],
  tags: [{ tag: 'Free', quote: 'Free diapers' }, { tag: 'Black-Owned', quote: 'Black-owned' }],
}
const check = (change: Partial<Details> = {}, on = pages) => confirmed({ ...details, ...change }, on, CITIES, now)

it('keeps details the website confirms and notes a second source', () => {
  expect(check()).toMatchObject({
    title: 'Roots Center', address: '100 N Main St, Oakland, CA 94612', phone: '(510) 555-0100', cost: 'Free', tags: ['Free'],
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

it('never treats a directory or a missing page as the official website', () => {
  expect(check({ official_page: 1 })).toBeNull()
  expect(check({ official_page: 9 })).toBeNull()
  expect(check({}, [{ ...pages[0], url: 'https://m.yelp.com/biz/roots' }])).toBeNull()
})

it('leaves out details the website does not say', () => {
  expect(check({ phone: '510-555-0199' })).toMatchObject({ phone: '', second_source_url: null })
  expect(check({ cost: quote('Free', 'Mon to Fri') })!.cost).toMatch(/doesn't say/)
  expect(check({ cost: quote('Free', 'always free of charge') })!.cost).toMatch(/doesn't say/)
  expect(check({ schedule: quote('Open 24 hours', 'open 24 hours') })!.schedule_text).toMatch(/not found/)
  expect(check({ eligibility: quote('Everyone', '') })!.eligibility).toBe('')
  expect(check({ zip: '94601' })!.address).toBe('100 N Main St, Oakland, CA')
})

it('counts a second source only when it is another site with the same address and phone', () => {
  expect(check({}, [pages[0], { ...pages[0], url: 'https://example.org/contact' }])!.second_source_url).toBeNull()
  expect(check({}, [pages[0], { ...pages[1], text: '100 N Main St, Oakland. 510-555-0142' }])!.second_source_url).toBeNull()
})

it('recognizes the same address written differently', () => {
  expect(placeKey({ city: 'Oakland', address: '100 North Main Street, Suite 4, Oakland, CA' })).toBe(placeKey({ city: 'Oakland', address: '100 N. Main St Ste 4, Oakland' }))
  expect(placeKey({ city: 'Oakland', address: '100 Main St' })).not.toBe(placeKey({ city: 'Berkeley', address: '100 Main St' }))
})
