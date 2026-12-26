import { expect, it } from 'vitest'
import { branchesFrom, LEGAL_OFFICES, legalOfficeFrom, parkFrom, schoolFrom, weekText } from '../../supabase/functions/_shared/places.ts'

const school = {
  NCESSCH: '1', SCH_NAME: 'Rosa Parks Elementary', LSTREET1: '920 Allston Way', LCITY: 'Berkeley', NMCNTY: 'Alameda County', LZIP: '94710', PHONE: '(510) 644-8812', SURVYEAR: '2024-2025',
  LEA_NAME: 'Berkeley Unified', SY_STATUS_TEXT: 'Open', SCHOOL_TYPE_TEXT: 'Regular School', GSLO: 'KG', GSHI: '05', CHARTER_TEXT: 'No', LATCOD: '', LONCOD: '',
}
const park = { property_id: '1', property_name: 'Glen Canyon Park', propertytype: 'Regional Park', ownership: 'Recreation & Park', address: '70 Elk St', city: 'San Francisco', zipcode: '94131' }

it('imports open schools with their grades', () => {
  expect(schoolFrom(school)).toMatchObject({ eligibility: 'Grades K to 5. Call to ask about enrolling', neighborhood: 'West Berkeley' })
  expect(schoolFrom({ ...school, SY_STATUS_TEXT: 'New' })).not.toBeNull()
  expect(schoolFrom({ ...school, SY_STATUS_TEXT: 'Inactive' })).toBeNull()
  expect(schoolFrom({ ...school, LCITY: 'Petaluma', NMCNTY: 'Marin County' })).toBeNull()
  expect(schoolFrom({ ...school, SCH_NAME: 'Home and Hospital Program' })).toBeNull()
})

it('tells West Oakland from Chinatown, which share a ZIP code', () => {
  const at = (LONCOD: string) => schoolFrom({ ...school, LCITY: 'Oakland', LZIP: '94607', LONCOD })?.neighborhood
  expect(at('-122.2975')).toBe('West Oakland')
  expect(at('-122.2673')).toBe('Chinatown')
})

it('lists a park once, with what the city records there', () => {
  expect(parkFrom(park, ["Children's Play Area", 'Road'])).toMatchObject({ tags: ['Family-Friendly'], what_to_know: ['City records list: playground.', expect.any(String)] })
  expect(parkFrom({ ...park, city: 'Pacifica' }, [])).toBeNull()
  expect(parkFrom({ ...park, property_name: 'Golden Gate Park - Section 1' }, ['Soccer Field'])?.what_to_know?.[0]).toMatch(/sports field.*exact spot/)
  expect(parkFrom({ ...park, property_name: 'Golden Gate Park - Section 2' }, [])).toBeNull()
})

it('groups days with the same hours', () => {
  expect(weekText(['2 PM – 6 PM', '10 AM – 7 PM', '10 AM – 7 PM', '10 AM – 7 PM', '2 PM – 6 PM', 'Closed', 'Closed']))
    .toBe('Mon 2 PM – 6 PM; Tue–Thu 10 AM – 7 PM; Fri 2 PM – 6 PM; Sat–Sun closed')
})

it('double-checks a library branch by phone and house number', () => {
  const row = `<tr><th><a href="/almaden" class="c">Almaden Branch Library</a><br><a href="x">6445 Camden Avenue, San Jose, CA 95120</a><a href="tel:1-408-808-3040">1</a></th>${'<td>Closed</td>'.repeat(7)}</tr>`
  const city = (FULLADDR: string) => [{ NAME: 'Almaden Library', FULLADDR, PHONE: '408-808-3040' }]
  expect(branchesFrom(row, city('6445 Camden Ave'))[0].second_source_url).toBeTruthy()
  expect(branchesFrom(row, city('1 Other St'))[0].second_source_url).toBeNull()
})

it('drops a legal aid office when its page has another address', () => {
  const page = '<b>Address</b>: 1800 Market Street, 3rd Floor, San Francisco, CA 94102 <b>Telephone</b>: (415) 982-1300 Office Hours: Monday through Friday, 9am — noon and 1pm — 5pm We are closed'
  expect(legalOfficeFrom(LEGAL_OFFICES[1], { address: '1800 Market Street', ZIP: '94102' }, page)).toMatchObject({ phone: '(415) 982-1300', schedule_text: 'Monday through Friday, 9am — noon and 1pm — 5pm' })
  expect(legalOfficeFrom(LEGAL_OFFICES[1], { address: '9 Other Street', ZIP: '94102' }, page)).toBeNull()
})
