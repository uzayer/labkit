/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import { extractDois } from '../../src/ingestion/doi'
import { normalizeDoi } from '../../src/ingestion/normalize'

describe('extractDois', () => {
  test('finds the DOI in a citation line without its trailing punctuation', () => {
    const citation =
      'Saha, A. et al. 2024. Co-Learning. In CHI EA (https://doi.org/10.1145/3613905.3650969).'
    expect(extractDois(citation)).toEqual(['10.1145/3613905.3650969'])
  })

  test('keeps parentheses inside a DOI', () => {
    expect(extractDois('doi:10.1016/S0140-6736(05)67889-0, 2006')).toEqual([
      '10.1016/S0140-6736(05)67889-0',
    ])
  })

  test('lists each DOI once, whatever its case', () => {
    expect(extractDois('10.1109/ABC.2014.1 and 10.1109/abc.2014.1 and 10.2196/76934')).toEqual([
      '10.1109/ABC.2014.1',
      '10.2196/76934',
    ])
  })

  test('rejects path traversal, since a DOI goes into request URLs', () => {
    expect(extractDois('10.1145/../../admin')).toEqual([])
  })

  test('returns nothing for text without a DOI', () => {
    expect(extractDois('Version 10.4 of the report, pages 10/12')).toEqual([])
  })

  // Known bug: the query or fragment of a pasted link is kept as part of the DOI,
  // so the lookup asks Crossref for a DOI that doesn't exist.
  test.failing('drops the query string and fragment of a pasted link', () => {
    expect(extractDois('https://dl.acm.org/doi/10.1145/3544548.3580661?casa_token=abc')).toEqual([
      '10.1145/3544548.3580661',
    ])
  })
})

describe('normalizeDoi', () => {
  test('gives every form of a DOI the same key', () => {
    for (const form of [
      '10.1145/ABC.123',
      'https://doi.org/10.1145/abc.123',
      'http://dx.doi.org/10.1145/Abc.123',
    ]) {
      expect(normalizeDoi(form)).toBe('10.1145/abc.123')
    }
  })
})
