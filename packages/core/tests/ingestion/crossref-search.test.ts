/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import {
  bibliographicQuery,
  decideCrossrefSearch,
  type BibliographicInput,
} from '../../src/ingestion/crossref-search'
import { fixtureNames, readFixture } from './fixtures'

interface SearchFixture {
  input: BibliographicInput
  /** Labelled by hand: the right DOI, or null when Crossref doesn't hold the work. */
  expected: { doi: string | null; alsoCorrect?: string[] }
  body: { message: { items: unknown[] } }
}

function search(name: string) {
  const { input, expected, body } = readFixture<SearchFixture>('search', name)
  const decision = decideCrossrefSearch(input, bibliographicQuery(input), body.message.items)
  return { decision, expected }
}

describe('recorded title and citation searches', () => {
  test('a wrong DOI is never auto-applied', () => {
    const wrong = fixtureNames('search').flatMap((name) => {
      const { decision, expected } = search(name)
      if (decision.status !== 'accepted') return []
      const right = [expected.doi, ...(expected.alsoCorrect ?? [])]
      return right.includes(decision.doi) ? [] : [`${name}: ${decision.doi}`]
    })
    expect(wrong).toEqual([])
  })

  test('a clear hit is accepted', () => {
    expect(search('ahmed2014protibadi').decision).toMatchObject({
      status: 'accepted',
      doi: '10.1145/2556288.2557376',
    })
  })

  test('an article the journal deposited twice is left for a person to pick', () => {
    const { decision } = search('ahmed2017ifreephony')
    expect(decision.status).toBe('review')
    expect(decision.candidates.map((candidate) => candidate.doi)).toEqual(
      expect.arrayContaining(['10.32890/jict2017.16.1.8228', '10.32890/jict2017.16.1.10']),
    )
  })
})

describe('evidence needed to auto-apply a hit', () => {
  const input = {
    title: 'Mobile health records for rural clinics',
    year: 2021,
    authors: ['Ann Hall'],
    venue: 'Journal of Rural Health',
  }
  const hit = {
    DOI: '10.1111/jrh.1',
    score: 60,
    type: 'journal-article',
    title: [input.title],
    author: [{ given: 'Ann', family: 'Hall' }],
    issued: { 'date-parts': [[2021]] },
    'container-title': [input.venue],
  }
  const decide = (overrides: object) =>
    decideCrossrefSearch(input, input.title, [{ ...hit, ...overrides }]).status

  test('title, year, author and venue agreeing is enough', () => {
    expect(decide({})).toBe('accepted')
  })

  test('the same title and author in another year and venue is not', () => {
    expect(
      decide({ issued: { 'date-parts': [[2017]] }, 'container-title': ['Telemedicine Letters'] }),
    ).toBe('review')
  })

  test('a preprint copy of a paper cited from a journal is not', () => {
    expect(decide({ 'container-title': ['SSRN Electronic Journal'] })).toBe('review')
  })
})
