/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'

import {
  authorKey,
  cleanText,
  namesCompatible,
  namesPair,
  nearDuplicateNames,
  normalizeTitle,
  normalizeVenueName,
} from '../../src/ingestion/normalize'

test('titles compare equal across case, punctuation and quote style', () => {
  expect(normalizeTitle('“AM I Safe?”  Looking at Data-Privacy')).toBe(
    normalizeTitle('Am I safe: looking at data privacy'),
  )
})

describe('normalizeTitle across scripts', () => {
  test.each([
    [
      'HCI Across Borders: Towards Global Solidarity',
      'hci across borders towards global solidarity',
    ],
    ['“AM I Safe?”  Looking at Data-Privacy', 'am i safe looking at data privacy'],
    ["Users' snake_case & C++ (2nd ed.)", 'users snake_case c 2nd ed'],
    ['Women’s Safety™', 'women s safety'],
  ])('the key of an unaccented Latin title is unchanged: %s', (title, key) => {
    expect(normalizeTitle(title)).toBe(key)
  })

  test('accented letters are kept, whichever Unicode form they arrive in', () => {
    const composed = 'Étude à São Paulo'.normalize('NFC')
    expect(normalizeTitle(composed)).toBe('étude à são paulo'.normalize('NFC'))
    expect(normalizeTitle(composed.normalize('NFD'))).toBe(normalizeTitle(composed))
    expect(normalizeTitle('ÉTUDE À SÃO PAULO')).toBe(normalizeTitle(composed))
    expect(normalizeTitle('Café')).not.toBe(normalizeTitle('Cafè'))
  })

  test('Bengali vowel signs and conjuncts are kept, and joiners ignored', () => {
    expect(normalizeTitle('কি')).not.toBe(normalizeTitle('কু'))
    expect(normalizeTitle('বিশ্ববিদ্যালয়'.normalize('NFD'))).toBe(
      normalizeTitle('বিশ্ববিদ্যালয়'.normalize('NFC')),
    )
    expect(normalizeTitle('র\u200d্যাব')).toBe(normalizeTitle('র্যাব'))
  })

  test('compatibility forms match their plain spelling, and emoji leave nothing behind', () => {
    expect(normalizeTitle('CO₂ eﬀects')).toBe('co2 effects')
    expect(normalizeTitle('Health ❤️')).toBe('health')
  })
})

test('cleanText decodes repeatedly escaped entities, then strips the tags they hid', () => {
  expect(cleanText('Information &amp;amp; Communication')).toBe('Information & Communication')
  expect(cleanText('CO&lt;sub&gt;2&lt;/sub&gt; levels')).toBe('CO 2 levels')
})

describe('normalizeVenueName', () => {
  test('ignores the year, the edition number and "Proceedings of the"', () => {
    const chi = normalizeVenueName('CHI Conference on Human Factors in Computing Systems')
    expect(
      normalizeVenueName(
        'Proceedings of the 2023 CHI Conference on Human Factors in Computing Systems',
      ),
    ).toBe(chi)
    expect(normalizeVenueName('13th International Conference on ICT')).toBe(
      normalizeVenueName('International Conference on ICT'),
    )
  })

  test('keeps Bengali venues that differ only in vowel signs apart', () => {
    expect(normalizeVenueName('বাংলা')).not.toBe(normalizeVenueName('বিংলে'))
  })

  test('keeps Extended Abstracts apart from the main conference', () => {
    expect(
      normalizeVenueName(
        'Extended Abstracts of the 2023 CHI Conference on Human Factors in Computing Systems',
      ),
    ).not.toBe(normalizeVenueName('CHI Conference on Human Factors in Computing Systems'))
  })
})

describe('person names', () => {
  test.each([
    ['N. Ahmed', 'Nova Ahmed'],
    ['Md. Sabbir Ahmed', 'Mohammad Sabbir Ahmed'],
    ['Laura S. Gaytán-Lugo', 'Laura Sanely Gaytan-Lugo'],
  ])('%s can be %s', (a, b) => {
    expect(namesPair(a, b)).toBe(true)
    expect(namesPair(b, a)).toBe(true)
  })

  test('a shared initial is not enough when both given names are printed in full', () => {
    expect(namesCompatible('Saiful Islam', 'Salekul Islam')).toBe(true)
    expect(namesPair('Saiful Islam', 'Salekul Islam')).toBe(false)
  })

  test('sharing only "Md." says nothing about identity', () => {
    expect(namesCompatible('Md. Hasibur Rahman', 'Md. Jahidul Rahman')).toBe(false)
  })

  test('near duplicates are spelling variants, not identical names or other people', () => {
    expect(nearDuplicateNames('Susan M. Dray', 'Susan Dray')).toBe(true)
    expect(nearDuplicateNames('Susan Dray', 'susan  dray')).toBe(false)
    expect(nearDuplicateNames('Anik Saha', 'Anik Sinha')).toBe(false)
  })

  test('authorKey is the family name plus the first initial that discriminates', () => {
    expect(authorKey('Md. Sabbir Ahmed')).toBe('ahmed:s')
    expect(authorKey('Sabbir Ahmed')).toBe('ahmed:s')
    expect(authorKey('Sukarno')).toBe('sukarno')
    expect(authorKey(' ')).toBeNull()
  })
})
