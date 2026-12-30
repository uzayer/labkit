/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import { stageBibtexCandidates, stageCitationCandidates } from '../../src/ingestion/staging'

describe('BibTeX', () => {
  test('an entry with a DOI becomes a selected Candidate', async () => {
    const [candidate] = await stageBibtexCandidates(`@inproceedings{ahmed2014,
      title = {Protibadi: A platform for fighting sexual harassment in urban Bangladesh},
      author = {Ahmed, Syed Ishtiaque and Nova Ahmed},
      booktitle = {CHI 2014}, year = {2014},
      doi = {https://doi.org/10.1145/2556288.2557376}
    }`)
    expect(candidate).toMatchObject({
      key: 'bibtex:ahmed2014',
      // Not sentence-cased: "Bangladesh" keeps its capital.
      title: 'Protibadi: A platform for fighting sexual harassment in urban Bangladesh',
      year: 2014,
      doi: '10.1145/2556288.2557376',
      selected: true,
      raw: {
        authors: [{ fullName: 'Syed Ishtiaque Ahmed' }, { fullName: 'Nova Ahmed' }],
        venue: 'CHI 2014',
      },
    })
  })

  test('an entry without a usable DOI is kept, unselected and explained', async () => {
    const candidates = await stageBibtexCandidates(`
      @misc{none, title = {No DOI}}
      @misc{bad, title = {Bad DOI}, doi = {10.1145/../../admin}}`)
    expect(candidates).toHaveLength(2)
    for (const candidate of candidates) {
      expect(candidate.doi).toBeUndefined()
      expect(candidate.selected).toBe(false)
      expect(candidate.note).toContain('no DOI')
    }
  })

  test('reads a DOI field with a prefix, a link tail or angle brackets', async () => {
    const sici = '10.1002/(SICI)1097-4679(199911)55:11<1359::AID-JCLP5>3.0.CO;2-1'
    for (const [field, doi] of [
      ['doi:10.1145/2556288.2557376', '10.1145/2556288.2557376'],
      ['DOI: https://doi.org/10.1145/2556288.2557376', '10.1145/2556288.2557376'],
      ['https://dl.acm.org/doi/10.1145/2556288.2557376?casa_token=a', '10.1145/2556288.2557376'],
      ['https://doi.org/10.1145/2556288.2557376#abstract', '10.1145/2556288.2557376'],
      // A closing bracket belongs to the DOI here.
      ['10.1061/(ASCE)0733-9445(2005)131:9(1364)', '10.1061/(asce)0733-9445(2005)131:9(1364)'],
      [sici, sici.toLowerCase()],
      [sici.replace('<', '&lt;').replace('>', '&gt;'), sici.toLowerCase()],
    ]) {
      const [candidate] = await stageBibtexCandidates(`@misc{a, title = {T}, doi = {${field}}}`)
      expect(candidate).toMatchObject({ doi, selected: true })
      expect(candidate.note).toBeUndefined()
    }
  })

  test('a DOI field it cannot read whole is not cut down to a different DOI', async () => {
    for (const field of [
      '10.1145/123<b>4</b>',
      '10.1145/123 and 10.1145/456',
      'doi:10.1145/../../admin',
      'https://doi.org/10.1145/..?a=b',
    ]) {
      const [candidate] = await stageBibtexCandidates(`@misc{a, title = {T}, doi = {${field}}}`)
      expect(candidate.doi).toBeUndefined()
    }
  })

  test('two entries sharing a citation key stay separate Candidates', async () => {
    const candidates = await stageBibtexCandidates(
      '@misc{same, title = {First}}\n@misc{same, title = {Second}}',
    )
    expect(candidates.map((candidate) => candidate.title)).toEqual(['First', 'Second'])
    expect(new Set(candidates.map((candidate) => candidate.key)).size).toBe(2)
  })
})

describe('pasted citations', () => {
  // With a key set (Bun loads .env), staging would call Gemini.
  const key = process.env.GEMINI_API_KEY
  beforeAll(() => {
    delete process.env.GEMINI_API_KEY
  })
  afterAll(() => {
    if (key !== undefined) process.env.GEMINI_API_KEY = key
  })

  test('only a citation with exactly one DOI is selected', async () => {
    const candidates = await stageCitationCandidates(
      [
        'Rony et al. 2025. Burdens of Physicians. doi:10.2196/76934.',
        'Two papers: 10.1145/3544548.3580661 and 10.1145/3613905.3650969',
        'Nowfel et al. 2019. Sustainable Houses of Bangladesh. ICSNBE.',
      ].join('\n\n'),
    )
    expect(candidates.map(({ doi, selected }) => [doi, selected])).toEqual([
      ['10.2196/76934', true],
      [undefined, false],
      [undefined, false],
    ])
    expect(candidates[1].note).toContain('ambiguous')
  })

  test('escaped angle brackets in a DOI are decoded', async () => {
    const [candidate] = await stageCitationCandidates(
      'A 1999 paper. 10.1002/(SICI)1097-4679(199911)55:11&lt;1359::AID-JCLP5&gt;3.0.CO;2-1',
    )
    expect(candidate).toMatchObject({
      doi: '10.1002/(SICI)1097-4679(199911)55:11<1359::AID-JCLP5>3.0.CO;2-1',
      selected: true,
    })
  })
})
