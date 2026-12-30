/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import { normalizeDoi } from '../../src/ingestion/normalize'
import {
  authorKeysOf,
  isPreprintEntry,
  planVersionLinks,
  titleMatches,
  type PublicationLookupEntry,
} from '../../src/ingestion/versions'
import { crossrefFields } from './fixtures'

function publication(doi: string, fixture: string) {
  const fields = crossrefFields(fixture)
  const entry: PublicationLookupEntry = {
    id: doi,
    doi: normalizeDoi(doi),
    title: fields.title!,
    year: fields.year,
    type: fields.type,
    status: fields.status,
    authorKeys: authorKeysOf(fields.authors!.map((a) => `${a.given} ${a.family}`)),
  }
  return { entry, relations: fields.relations }
}

const preprint = publication('10.2196/preprints.76934', '10.2196_preprints.76934')
const published = publication('10.2196/76934', '10.2196_76934')

// CONTEXT.md, Publication: a preprint and its published version are linked, never merged.
describe('version links', () => {
  test('a Crossref relation links the pair whichever is imported second', () => {
    const link = { preprint: preprint.entry, published: published.entry }
    expect(
      planVersionLinks(preprint.entry, { relations: preprint.relations }, [published.entry]).links,
    ).toMatchObject([link])
    // Without the published record's own relation, the preprint's still finds the link.
    expect(
      planVersionLinks(
        published.entry,
        {},
        [preprint.entry],
        new Map([[preprint.entry.id, preprint.relations!]]),
      ).links,
    ).toMatchObject([link])
  })

  test('two published versions of one preprint are left for a person', () => {
    const second = { ...published.entry, id: 'second', doi: '10.1000/second' }
    const plan = planVersionLinks(
      preprint.entry,
      { relations: { publishedVersions: ['10.2196/76934', '10.1000/second'], preprints: [] } },
      [published.entry, second],
    )
    expect(plan.links).toEqual([])
    expect(plan.ambiguous).toEqual([published.entry, second])
  })

  test('an SSRN record is a preprint although Crossref calls it a journal article', () => {
    const { entry } = publication('10.2139/ssrn.4190884', '10.2139_ssrn.4190884')
    expect(entry.type).toBe('journal')
    expect(isPreprintEntry(entry)).toBe(true)
  })
})

describe('duplicate suggestions by title', () => {
  const { entry } = published
  const copy: PublicationLookupEntry = { ...entry, id: 'copy', doi: undefined }

  test('a preprint matches its published version despite the "(Preprint)" suffix', () => {
    expect(titleMatches(preprint.entry, [entry])).toEqual([
      { entry, reason: 'preprint-title-match' },
    ])
  })

  test('a copy without a DOI matches, up to one year apart', () => {
    expect(titleMatches({ ...copy, year: 2024 }, [entry])).toEqual([
      { entry, reason: 'title-match' },
    ])
    expect(titleMatches({ ...copy, year: 2023 }, [entry])).toEqual([])
  })

  test('the same title by other authors, or under another journal DOI, does not match', () => {
    expect(titleMatches({ ...copy, authorKeys: ['smith:j'] }, [entry])).toEqual([])
    expect(titleMatches({ ...copy, doi: '10.1000/other' }, [entry])).toEqual([])
  })
})
