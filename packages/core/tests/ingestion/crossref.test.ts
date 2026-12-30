/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import { mapCrossrefToPublicationFields } from '../../src/ingestion/crossref'
import { crossrefFields } from './fixtures'

describe('recorded Crossref responses', () => {
  test('CHI 2023 paper', () => {
    const fields = crossrefFields('10.1145_3544548.3580661')
    expect(fields).toMatchObject({
      title:
        'MFS Design in Appstore-enabled Smart Featurephones for Low-literate, Marginalized Communities',
      type: 'conference',
      venueName: 'Proceedings of the 2023 CHI Conference on Human Factors in Computing Systems',
      pageStart: '1',
      pageEnd: '19',
      year: 2023,
      publicationDate: '2023-04-19T00:00:00.000Z',
    })
    expect(fields.status).toBeUndefined()
    expect(fields.authors?.map(({ given, family, orcid }) => [given, family, orcid])).toEqual([
      ['Mohammad', 'Rayed', '0000-0002-0373-6676'],
      ['Tawfique', 'Elahi', '0000-0001-9336-9584'],
      ['Shaikh Shawon', 'Arefin Shimon', '0000-0001-5007-2828'],
      ['Nova', 'Ahmed', '0000-0002-7715-1742'],
    ])
  })

  test('JMIR article: single-page number, plain-text abstract and its preprint', () => {
    const fields = crossrefFields('10.2196_76934')
    expect(fields).toMatchObject({
      type: 'journal',
      venueName: 'Interactive Journal of Medical Research',
      issn: ['1929-073X'],
      volume: '14',
      pageStart: 'e76934',
      publicationDate: '2025-09-26T00:00:00.000Z',
      relations: { publishedVersions: [], preprints: ['10.2196/preprints.76934'] },
    })
    expect(fields.pageEnd).toBeUndefined()
    expect(fields.abstract).toStartWith('Background The COVID-19 pandemic')
    expect(fields.abstract).not.toMatch(/<|jats/)
  })

  test('JMIR preprint: preprint type and status, and its published version', () => {
    expect(crossrefFields('10.2196_preprints.76934')).toMatchObject({
      type: 'preprint',
      status: 'preprint',
      relations: { publishedVersions: ['10.2196/76934'], preprints: [] },
    })
  })

  test('book chapter with only a year in print is dated 1 January', () => {
    expect(crossrefFields('10.1007_978_3_031_34586_9_3')).toMatchObject({
      type: 'book-chapter',
      pageStart: '33',
      pageEnd: '45',
      year: 2023,
      publicationDate: '2023-01-01T00:00:00.000Z',
    })
  })

  test('an ORCID the author signed in with is told apart from one the publisher typed', () => {
    const authenticated = (name: string) =>
      crossrefFields(name).authors?.find((author) => author.orcid)?.orcidAuthenticated
    expect(authenticated('10.1128_msystems.00927_22')).toBe(true)
    expect(authenticated('10.1145_3544548.3580661')).toBe(false)
  })

  test('a DOI Crossref does not hold (arXiv is with DataCite) maps to nothing', () => {
    expect(crossrefFields('10.48550_arxiv.2208.08907')).toEqual({})
  })
})

describe('title and subtitle', () => {
  const titleOf = (title: string, subtitle: string) =>
    mapCrossrefToPublicationFields({ message: { title: [title], subtitle: [subtitle] } }).title

  test('a separately deposited subtitle is joined with one colon', () => {
    expect(titleOf('Kotha Bondhu:', 'Sign Language to Voice')).toBe(
      'Kotha Bondhu: Sign Language to Voice',
    )
  })

  test('a subtitle already in the title is not repeated', () => {
    expect(titleOf('Kotha Bondhu: Sign Language to Voice', 'SIGN LANGUAGE TO VOICE')).toBe(
      'Kotha Bondhu: Sign Language to Voice',
    )
  })

  test('a subtitle in another script is kept, and not repeated', () => {
    expect(titleOf('Foo', 'বাংলা ভাষা')).toBe('Foo: বাংলা ভাষা')
    expect(titleOf('Foo: বাংলা ভাষা', 'বাংলা ভাষা')).toBe('Foo: বাংলা ভাষা')
  })
})

test.each([
  ['1-10', '1', '10'],
  ['1–10', '1', '10'],
  ['1--10', '1', '10'],
  ['S188 - S190', 'S188', 'S190'],
  ['e76934', 'e76934', undefined],
  ['103-1-103-8', '103-1', '103-8'],
  ['103-1–103-8', '103-1', '103-8'],
  // Ambiguous: kept whole, not guessed at.
  ['103-1-8', '103-1-8', undefined],
  ['103-1-104-2', '103-1-104-2', undefined],
])('pages %s', (page, start, end) => {
  const fields = mapCrossrefToPublicationFields({ message: { page } })
  expect([fields.pageStart, fields.pageEnd]).toEqual([start, end])
})
