/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import type { OpenAlexAuthorship } from '../../src/ingestion/openalex'
import { matchPersonToTeam, mergeAuthors, planTeamLink } from '../../src/ingestion/people'

const NOVA_ORCID = '0000-0002-7715-1742'
const nova = {
  id: 'nova',
  name: 'Nova Ahmed',
  alternateNames: ['Nova Ahmed Chowdhury'],
  orcid: NOVA_ORCID,
}

// CONTEXT.md, Safe Match: an exact identifier or an exact full name, nothing weaker.
describe('Safe Match', () => {
  test('links on an ORCID when the printed name fits its holder', () => {
    expect(matchPersonToTeam({ fullName: 'N. Ahmed', orcid: NOVA_ORCID }, [nova])).toMatchObject({
      method: 'orcid',
      team: nova,
    })
  })

  test('links on an exact name or curated alternate name', () => {
    for (const fullName of ['nova ahmed', 'Nova Ahmed Chowdhury']) {
      expect(matchPersonToTeam({ fullName }, [nova])).toMatchObject({
        method: 'name-exact',
        team: nova,
      })
    }
  })

  test.each(['N. Ahmed', 'Nova Ahmad', 'Nova S. Ahmed'])(
    'does not link the similar name %s',
    (fullName) => {
      expect(matchPersonToTeam({ fullName }, [nova]).team).toBeNull()
    },
  )

  test('does not choose between two Team Members with the same name', () => {
    const namesake = { id: 'namesake', name: 'Nova Ahmed' }
    expect(matchPersonToTeam({ fullName: 'Nova Ahmed' }, [nova, namesake]).team).toBeNull()
  })

  test("an ORCID held by someone else is reported and left off the author's new record", () => {
    const plan = planTeamLink(
      { fullName: 'Anik Saha', orcid: NOVA_ORCID, orcidSource: 'crossref' },
      [nova],
    )
    expect(plan.match.team).toBeNull()
    expect(plan.match.conflicts).toEqual([{ identifier: 'orcid', value: NOVA_ORCID, holder: nova }])
    expect(plan.create).toMatchObject({ fullName: 'Anik Saha', orcid: undefined })
  })
})

describe('mergeAuthors', () => {
  const authorship = (name: string, institution: string, orcid?: string) =>
    ({
      displayName: name,
      rawAuthorName: name,
      orcid,
      institutions: [{ name: institution }],
    }) as OpenAlexAuthorship

  test('pairs the two sources by name, so a missing author shifts nothing', () => {
    const merged = mergeAuthors(
      [
        { given: 'Faria', family: 'Noor' },
        { given: 'Dipto', family: 'Das' },
        { given: 'Nova', family: 'Ahmed', orcid: NOVA_ORCID },
      ],
      [authorship('Nova Ahmed', 'North South University'), authorship('D. Das', 'Colorado')],
    )
    expect(merged.map((author) => [author.fullName, author.institutionName])).toEqual([
      ['Faria Noor', undefined],
      ['Dipto Das', 'Colorado'],
      ['Nova Ahmed', 'North South University'],
    ])
  })

  test('gives an ambiguous pairing to nobody', () => {
    const merged = mergeAuthors(
      [
        { given: 'Saiful', family: 'Islam' },
        { given: 'Salekul', family: 'Islam' },
      ],
      [authorship('S. Islam', 'United International University', '0000-0000-0000-0001')],
    )
    expect(merged.map((author) => [author.orcid, author.institutionName])).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ])
  })
})
