import { expect, it } from 'vitest'
import { KEY_NUMBERS, numbersFor } from './numbers.ts'

it('lists each number once, with an official page', () => {
  const all = KEY_NUMBERS.flatMap((g) => g.numbers)
  expect(new Set(all.map((n) => n.phone)).size).toBe(all.length)
  for (const n of all) expect(n.source).toMatch(/^https:\/\//)
})

it('finds numbers for what people type', () => {
  expect(numbersFor('homeless shelter')[0].name).toMatch(/shelter|211/)
  expect(numbersFor('unemployment').map((n) => n.phone)).toEqual(['1-800-300-5616'])
  expect(numbersFor('911').map((n) => n.phone)).toEqual(['911'])
  expect(numbersFor('call 988').map((n) => n.phone)).toEqual(['988'])
  for (const q of ['suicidal thoughts', 'I want to kill myself', 'depressed', 'self-harm', 'I want to hurt myself', 'I want to die']) expect(numbersFor(q)[0]?.phone).toBe('988')
  expect(numbersFor('police non-emergency')).toEqual([])
  expect(numbersFor('non-emergency poison control')[0].name).toBe('Poison Control')
  expect(numbersFor('non-emergency mental health support')[0].phone).toBe('988')
  expect(numbersFor('1 (800) 222-1222').map((n) => n.name)).toEqual(['Poison Control'])
  expect(numbersFor('food near 911 Main Street').map((n) => n.phone)).toContain('211')
  for (const q of ['I hurt my ankle', 'self defense class', 'health clinic', 'child support']) expect(numbersFor(q).map((n) => n.phone)).not.toContain('988')
  expect(numbersFor('yoga class')).toEqual([])
})
