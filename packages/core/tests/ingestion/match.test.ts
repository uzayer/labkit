/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import { matchTitle, resolveByName } from '../../src/ingestion/match'

const solidarity = { id: 'solidarity', title: 'HCI Across Borders: Towards Global Solidarity' }
const intersections = { id: 'intersections', title: 'HCI Across Borders and Intersections' }
const publications = [solidarity, intersections]

describe('matchTitle', () => {
  test('matches a title that differs only in case and punctuation', () => {
    expect(matchTitle('HCI across borders - towards global solidarity', publications)).toEqual({
      candidate: solidarity,
      method: 'exact',
      score: 1,
    })
  })

  test('matches a title cut off at the colon', () => {
    const protibadi = { id: 'protibadi', title: 'Protibadi: A Platform for Fighting Harassment' }
    expect(matchTitle('Protibadi', [...publications, protibadi])).toMatchObject({
      candidate: protibadi,
      method: 'prefix',
    })
  })

  test('refuses to choose when a cut-off title fits two Publications', () => {
    expect(matchTitle('HCI Across Borders', publications)).toEqual({
      candidate: null,
      method: 'none',
    })
  })

  test('tolerates a typo but not a different paper on the same subject', () => {
    expect(matchTitle('HCI Across Borders: Toward Global Solidarity', publications)).toMatchObject({
      candidate: solidarity,
      method: 'fuzzy',
    })
    expect(matchTitle('HCI Across Oceans: Local Solidarity', publications).candidate).toBeNull()
  })

  test('does not match two different Bengali titles', () => {
    const other = { id: 'other', title: 'নিরাপদ সড়ক' }
    expect(matchTitle('বাংলা ভাষা', [other]).candidate).toBeNull()
  })

  test('matches the same Bengali title despite punctuation', () => {
    const bengali = { id: 'bengali', title: 'বাংলা ভাষা: একটি সমীক্ষা' }
    expect(matchTitle('বাংলা ভাষা - একটি সমীক্ষা', [bengali]).method).toBe('exact')
  })

  test('a title with no letters or numbers matches nothing', () => {
    const symbols = { id: 'symbols', title: '???' }
    expect(matchTitle('!!!', [symbols, solidarity])).toEqual({ candidate: null, method: 'none' })
    expect(matchTitle('HCI Across Borders: Towards Global Solidarity', [symbols])).toEqual({
      candidate: null,
      method: 'none',
    })
  })
})

test('resolveByName prefers a full name over the same text as a short or alternate name', () => {
  const alternate = { id: 'alternate', name: 'Dhaka Lab', alternateNames: ['DIAL'] }
  const short = { id: 'short', name: 'Design Inclusion and Access Lab', shortName: 'DIAL' }
  const full = { id: 'full', name: 'DIAL' }
  expect(resolveByName(' dial ', [alternate, short, full])).toBe(full)
  expect(resolveByName('dial', [alternate, short])).toBe(short)
  expect(resolveByName('dial', [alternate])).toBe(alternate)
  expect(resolveByName('DIA', [alternate, short, full])).toBeNull()
})
