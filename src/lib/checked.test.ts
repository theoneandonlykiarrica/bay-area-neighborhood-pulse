import { expect, it } from 'vitest'
import { CHECKED, checkedListing, missingFrom } from '../../supabase/functions/_shared/checked.ts'
import { CATEGORIES, cleanArea } from '../../supabase/functions/_shared/domain.ts'

const pantry = CHECKED.find((p) => p.id === 'salvation-army-san-jose')!
const page = `<p>359 North 4th Street, San Jose</p><p>(408) 282-1165</p>${pantry.proof.map((p) => `<p>${p}</p>`).join('')}`

it('keeps a place only while its website still says the same thing', () => {
  expect(missingFrom(pantry, [page])).toEqual([])
  expect(missingFrom(pantry, [page.replace('282-1165', '555-0100')])).toEqual([pantry.phone])
  expect(missingFrom(pantry, [page.replace('359 North', '1359 North')])).toEqual(['359 N 4th'])
  expect(missingFrom(pantry, ['<h1>Slot online</h1>'])).toHaveLength(2 + pantry.proof.length)
})

it('has valid, unique entries', () => {
  expect(new Set(CHECKED.map((p) => p.id)).size).toBe(CHECKED.length)
  for (const p of CHECKED) {
    const l = checkedListing(p)
    expect(CATEGORIES).toContain(l.category)
    for (const page of p.pages) expect(page).toMatch(/^https:/)
    expect(cleanArea(l.city, l.neighborhood).neighborhood ?? '').toBe(l.neighborhood)
    expect(l.schedule_text!.length).toBeLessThanOrEqual(100)
  }
})
