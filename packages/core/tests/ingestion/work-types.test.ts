/// <reference types="bun" />
import { expect, test } from 'bun:test'

import {
  isPreprintServerDoi,
  mapBibtexType,
  mapCrossrefType,
  mapDataciteType,
  mapOpenAlexType,
} from '../../src/ingestion/work-types'

test.each([
  [mapCrossrefType('proceedings-article'), 'conference'],
  [mapCrossrefType('proceedings'), 'book'],
  [mapOpenAlexType('review'), 'journal'],
  [mapDataciteType('ConferencePaper'), 'conference'],
  [mapBibtexType('PhdThesis'), 'thesis'],
])('%o maps to %s', (mapping, type) => {
  expect(mapping).toMatchObject({ type, mapped: true })
})

test('a Crossref posted-content subtype decides between preprint, report and thesis', () => {
  expect(mapCrossrefType('posted-content')?.type).toBe('preprint')
  expect(mapCrossrefType('posted-content', 'working_paper')?.type).toBe('report')
  expect(mapCrossrefType('posted-content', 'dissertation')?.type).toBe('thesis')
})

test('an unknown type is kept as `other` and flagged, never guessed or dropped', () => {
  expect(mapCrossrefType('peer-review')).toEqual({
    type: 'other',
    mapped: false,
    raw: 'crossref: peer-review',
  })
  // arXiv files every paper as Text, so Text says nothing about the type.
  expect(mapDataciteType('Text')).toMatchObject({ type: 'other', mapped: false })
  expect(mapBibtexType('constructor')).toMatchObject({ type: 'other', mapped: false })
  expect(mapCrossrefType(undefined)).toBeUndefined()
})

test('preprint servers are recognised by DOI', () => {
  expect(isPreprintServerDoi('10.48550/arXiv.2208.08907')).toBe(true)
  expect(isPreprintServerDoi('10.2196/preprints.76934')).toBe(true)
  expect(isPreprintServerDoi('10.2196/76934')).toBe(false)
  expect(isPreprintServerDoi(undefined)).toBe(false)
})
