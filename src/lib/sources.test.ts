import { expect, it } from 'vitest'
import { eventFrom, healthCenterFrom, pageConfirms, parseCsvLine, providerFor } from '../../supabase/functions/_shared/sources.ts'

const site = {
  'BPHC Assigned Number': 'BPS-1', 'Site Name': 'SILVER AVENUE HEALTH CENTER', 'Site Address': '1525 Silver Ave', 'Site City': 'San Francisco',
  'Site State Abbreviation': 'CA', 'Site Postal Code': '94134-1234', 'Site Telephone Number': '415-657-1700', 'Site Status Description': 'Active',
  'Health Center Location Type Description': 'Permanent', 'Health Center Service Delivery Site Location Setting Description': 'Freestanding',
  'Health Center Name': 'SAN FRANCISCO COMMUNITY CLINIC CONSORTIUM',
}
const event = {
  id: '1_sfpl', event_name: 'Storytime: For Families', event_start_date: '2027-01-23T00:00:00.000', start_time: '10:00:00', end_time: '10:30:00',
  more_info: 'https://sfpl.org/events/1', fee: false, site_address: '500 Cortland Avenue', analysis_neighborhood: 'Bernal Heights',
}

it('reads quoted CSV cells', () => {
  expect(parseCsvLine('a,"b, ""c""",,d\r')).toEqual(['a', 'b, "c"', '', 'd'])
})

it('imports only sites the public can visit', () => {
  expect(healthCenterFrom(site, 'South of Market')).toMatchObject({ title: 'Silver Avenue Health Center', neighborhood: 'SOMA', address: '1525 Silver Ave, San Francisco, CA 94134' })
  expect(healthCenterFrom({ ...site, 'Health Center Location Type Description': 'Mobile' })).toBeNull()
  expect(healthCenterFrom({ ...site, 'Site City': 'Fresno' })).toBeNull()
  expect(healthCenterFrom({ ...site, 'BPHC Assigned Number': 'BPS-H80-001843' })).toBeNull()
})

it('needs both the street and the phone to match a provider', () => {
  const at = (address_1: string, telephone_number: string) => [{ number: '1', addresses: [{ address_purpose: 'LOCATION', address_1, telephone_number }] }]
  expect(providerFor(site, at('1525 SILVER AVENUE', '(415) 657-1700'))?.number).toBe('1')
  expect(providerFor(site, at('1525 SILVER AVENUE', '415-657-1701'))).toBeUndefined()
  expect(providerFor({ ...site, 'Site Telephone Number': '415-657-1700 x750' }, at('1525 SILVER AVENUE', '415-657-1700'))?.number).toBe('1')
  expect(providerFor(site, at('9 OTHER ST', '415-657-1700'))).toBeUndefined()
})

it('confirms an event only when its page gives the same start and it is still on', () => {
  const page = (time: string, title = 'Storytime') => `<h1 class="t"><span>${title}</span></h1><time datetime="2027-01-23T${time}:00-08:00/x">`
  expect(eventFrom(event)?.event_date).toBe('2027-01-23T18:00:00.000Z')
  expect(pageConfirms(event, page('10:00'))).toBe(true)
  expect(pageConfirms(event, page('11:00'))).toBe(false)
  expect(pageConfirms(event, page('10:00', 'CANCELED: Storytime'))).toBe(false)
})

it('names every group an event welcomes', () => {
  const who = (age_group_eligibility_tags?: string) => eventFrom({ ...event, age_group_eligibility_tags })?.eligibility
  expect(who('TAY (Ages 18-24)s, Teens (Ages 13-18)s')).toBe('For teens and adults')
  expect(who('Families, Babies, Toddlers or Preschoolers')).toBe('For young children and families')
  expect(who('Babies, Toddlers or Preschoolers')).toBe('For young children and families')
  expect(who('Children/Pre-Teens (Ages 5-13)')).toBe('For children')
  expect(who('TAY (Ages 18-24)s, All Ages')).toBe('All ages')
  expect(who()).toBe('')
})
