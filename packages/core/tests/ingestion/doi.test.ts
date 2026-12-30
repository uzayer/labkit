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

  test('drops the query string and fragment of a pasted link', () => {
    for (const link of [
      'https://dl.acm.org/doi/10.1145/3544548.3580661?casa_token=abc',
      'https://dl.acm.org/doi/10.1145/3544548.3580661#abstract',
      'dl.acm.org/doi/10.1145/3544548.3580661?a=b#abstract',
      '(https://doi.org/10.1145/3544548.3580661?a=b).',
      'https://example.org/article?id=10.1145/3544548.3580661&type=printable',
    ]) {
      expect(extractDois(link)).toEqual(['10.1145/3544548.3580661'])
    }
  })

  test('keeps ? and # in a bare DOI, where they are legal', () => {
    expect(extractDois('doi:10.1234/a?b#c')).toEqual(['10.1234/a?b#c'])
  })

  test('reads angle brackets in older DOIs, escaped or not', () => {
    const doi = '10.1002/(SICI)1097-4679(199911)55:11<1359::AID-JCLP5>3.0.CO;2-1'
    const escaped = doi.replace('<', '&lt;').replace('>', '&gt;')
    expect(extractDois(`${doi}.`)).toEqual([doi])
    expect(extractDois(`https://doi.org/${escaped}?a=b`)).toEqual([doi])
    expect(extractDois(`<a href="https://doi.org/${escaped}">${escaped}</a>`)).toEqual([doi])
  })

  test('stops at an HTML tag after a DOI, escaped or not', () => {
    for (const tag of ['</a>', '<br>2.0', '<o:p></o:p>', '&lt;/a&gt;']) {
      expect(extractDois(`10.1145/3544548.3580661${tag} text`)).toEqual(['10.1145/3544548.3580661'])
    }
  })

  test('rejects path traversal inside a link with a query string', () => {
    expect(extractDois('https://doi.org/10.1145/../admin?a=b')).toEqual([])
    expect(extractDois('https://doi.org/10.1145/..?a=b')).toEqual([])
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
