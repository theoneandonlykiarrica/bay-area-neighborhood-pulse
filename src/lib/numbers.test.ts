import { expect, it } from 'vitest'
import { KEY_NUMBERS, numbersFor } from './numbers.ts'

it('lists each number once, with an official page', () => {
  const all = KEY_NUMBERS.flatMap((g) => g.numbers)
  expect(new Set(all.map((n) => n.phone)).size).toBe(all.length)
  for (const n of all) expect(n.source).toMatch(/^https:\/\//)
})

const phones = (query: string) => numbersFor(query).map((n) => n.phone)

it('finds numbers for what people type', () => {
  expect(phones('homeless shelter')).toEqual(expect.arrayContaining(['211', '408-385-2400']))
  expect(phones('unemployment')).toEqual(['1-800-300-5616'])
  expect(phones('food stamps')[0]).toBe('1-877-847-3663')
  expect(phones('help with rent')).toEqual(['211'])
  for (const q of ['yoga class', 'day care', 'holiday events', 'phone number']) expect(phones(q)).toEqual([])
})

it('finds a number by the number itself, but not in a street address', () => {
  for (const q of ['911', 'I need 911', '911!']) expect(phones(q)).toEqual(['911'])
  for (const q of ['988?', 'call 988', '988 hotline']) expect(phones(q)).toEqual(['988'])
  expect(phones('1 (800) 222-1222')).toEqual(['1-800-222-1222'])
  expect(phones('food near 911 Main Street')).toContain('211')
  expect(phones('food near 911 Main Street')).not.toContain('911')
  expect(phones('food near 911 Broadway')).toContain('211')
  expect(phones('help with $911 rent')).toEqual(['211'])
})

it('shows 988 for a crisis and not for common words', () => {
  for (const q of ['suicidal thoughts', 'I want to kill myself', 'depressed', 'self-harm', 'I want to hurt myself', 'I want to die', 'thoughts of ending my life', 'take my own life'])
    expect(phones(q)[0]).toBe('988')
  expect(phones('I want to die, is 211 the right number?')).toEqual(['988', '211'])
  for (const q of ['I hurt my ankle', 'self defense class', 'health clinic', 'child support']) expect(phones(q)).not.toContain('988')
})

it('leaves 911 out of non-emergency searches', () => {
  for (const q of ['police non-emergency', 'police non-emergency line', 'non emergency police']) expect(phones(q)).toEqual([])
  expect(phones('non-emergency poison control')).toEqual(['1-800-222-1222'])
  expect(phones('non-emergency mental health support')[0]).toBe('988')
})
