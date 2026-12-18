import type { DateField, SelectField } from 'payload'

import { datePrecisionField } from './datePrecision'
import { drawnElsewhere } from './form'

/**
 * A date typed as far as it is known: "2024", "March 2024" or "11 March 2024". What was
 * typed decides `datePrecision`, so nobody is asked for it. Stored as before: the first day
 * of what is known, at noon UTC, with the precision beside it.
 */
export type Precision = 'day' | 'month' | 'year'
export type Reading =
  | { day: string; precision: Precision; problem?: undefined }
  | { day?: undefined; precision?: undefined; problem: string }

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const [FIRST_YEAR, LAST_YEAR] = [1900, 2100]
const EXAMPLES = 'Try 2024, March 2024 or 11 March 2024.'

const two = (n: number) => String(n).padStart(2, '0')
const problem = (text: string): Reading => ({ problem: text })

const reading = (year: number, month?: number, day?: number): Reading => {
  if (year < FIRST_YEAR || year > LAST_YEAR)
    return problem(`Enter a year between ${FIRST_YEAR} and ${LAST_YEAR}.`)
  if (month === undefined) return { day: `${year}-01-01`, precision: 'year' }
  if (month < 1 || month > 12) return problem(`There is no month ${month}. ${EXAMPLES}`)
  if (day === undefined) return { day: `${year}-${two(month)}-01`, precision: 'month' }
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day < 1 || day > days)
    return problem(`${MONTHS[month - 1]} ${year} has ${days} days, so there is no day ${day}.`)
  return { day: `${year}-${two(month)}-${two(day)}`, precision: 'day' }
}

/** The month a word names, in full or cut to three letters or more. */
const monthOf = (word: string) =>
  word.length < 3
    ? 0
    : MONTHS.findIndex((month) => month.toLowerCase().startsWith(word.toLowerCase())) + 1

/** Reads what someone typed. Never guesses: anything with two meanings is a problem. */
export function readDateText(text: string): Reading {
  const clean = text.trim().replace(/\s+/g, ' ')

  const iso = /^(\d{4})(?:([-/.])(\d{1,2})(?:\2(\d{1,2}))?)?$/.exec(clean)
  if (iso) {
    const [, year, , month, day] = iso
    return reading(Number(year), month ? Number(month) : undefined, day ? Number(day) : undefined)
  }

  const monthYear = /^(\d{1,2})[-/.](\d{4})$/.exec(clean)
  if (monthYear) return reading(Number(monthYear[2]), Number(monthYear[1]))

  const numbers = /^(\d{1,2})([-/. ])(\d{1,2})\2(\d{4}|\d{2})$/.exec(clean)
  if (numbers) {
    const [a, b] = [Number(numbers[1]), Number(numbers[3])]
    if (numbers[4].length === 2) return problem('Write the month as a word and the year in full.')
    const year = Number(numbers[4])
    // Only one of the two can be a month, or both say the same.
    if (a > 12 || a === b) return reading(year, b, a)
    if (b > 12) return reading(year, a, b)
    return problem(
      `Is that ${a} ${MONTHS[b - 1]} or ${b} ${MONTHS[a - 1]}? Write the month as a word.`,
    )
  }

  // With a word for the month, the parts can come in any order.
  const parts = clean
    .replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1')
    .split(/[\s,./-]+/)
    .filter((part) => part && part.toLowerCase() !== 'of')
  const words = parts.filter((part) => !/^\d+$/.test(part))
  const month = words.length === 1 ? monthOf(words[0]) : 0
  if (!month) return problem(`That isn’t a date we can read. ${EXAMPLES}`)
  const years = parts.filter((part) => /^\d{4}$/.test(part))
  const days = parts.filter((part) => /^\d{1,2}$/.test(part))
  if (years.length === 1 && days.length <= 1 && parts.length === 2 + days.length)
    return reading(Number(years[0]), month, days.length ? Number(days[0]) : undefined)
  if (!years.length) return problem('Add the year, with all four digits.')
  return problem(`That isn’t a date we can read. ${EXAMPLES}`)
}

const ORDER: Precision[] = ['year', 'month', 'day']

/** Which of the two says less. */
export const coarser = (a: Precision, b: Precision): Precision =>
  ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))]

/** What is stored for a day known this exactly. Noon, so it is that day in nearly every timezone. */
export const storedDate = (day: string, precision: Precision) =>
  `${precision === 'year' ? `${day.slice(0, 4)}-01-01` : precision === 'month' ? `${day.slice(0, 7)}-01` : day}T12:00:00.000Z`

/**
 * Whether this is a date as it is stored, which for older records can be "2019" or "2019-11".
 * Anything else in the field is text that couldn't be read, kept so it can be put right.
 */
const isStored = (value: string) =>
  /^\d{4}-\d{2}-\d{2}T/.test(value)
    ? !Number.isNaN(Date.parse(value))
    : /^\d{4}(-\d{2}){0,2}$/.test(value) && !readDateText(value).problem

/** The field's value as someone would type it. */
export const typedDate = (value: string, precision: Precision): string => {
  if (!isStored(value)) return value
  const date = new Date(value)
  const month = MONTHS[date.getUTCMonth()]
  return [
    ...(precision === 'day' ? [date.getUTCDate()] : []),
    ...(precision === 'year' ? [] : [month]),
    date.getUTCFullYear(),
  ].join(' ')
}

/** The date as the site prints it. */
export const printedDate = (value: string, precision: Precision) =>
  new Date(value).toLocaleDateString('en-US', {
    day: precision === 'day' ? 'numeric' : undefined,
    month: precision === 'year' ? undefined : 'long',
    timeZone: 'UTC',
    year: 'numeric',
  })

/**
 * The server has to refuse what the box couldn't read: a form leaves the last check to it,
 * and JavaScript would take "03/04/2024" for a date in March.
 */
export const checkDateText =
  ({ required = false } = {}) =>
  (value: unknown): string | true => {
    if (!value) return required ? 'This field is required.' : true
    if (value instanceof Date) return !Number.isNaN(value.getTime()) || EXAMPLES
    if (typeof value !== 'string') return EXAMPLES
    return isStored(value) || (readDateText(value).problem ?? true)
  }

/**
 * A date field drawn as one text box. The record needs `exactnessField` too, and the
 * `selectDatePrecision` hook for its list. Two dates that share one `datePrecision` name
 * each other in `pairedWith`, and both are kept only as exact as the vaguer one.
 *
 * Not for a collection with drafts: saving a draft skips the check on unreadable text.
 */
export const dateTextField = ({
  index,
  label,
  name,
  pairedWith,
  required = false,
  width,
}: {
  index?: boolean
  label?: string
  name: string
  pairedWith?: string
  required?: boolean
  width?: string
}): DateField => ({
  name,
  ...(label && { label }),
  type: 'date',
  ...(required && { required }),
  ...(index && { index }),
  validate: checkDateText({ required }),
  admin: {
    components: {
      Cell: '@labkit/core/client#PreciseDateCell',
      Field: { path: '@labkit/core/client#DateTextField', clientProps: { pairedWith } },
    },
    // It sets two fields at once, and bulk edit saves only the ones picked.
    disabled: { bulkEdit: true },
    width,
  },
})

/** `datePrecision`, for a form whose dates are `dateTextField`s. They fill it in. */
export const exactnessField = (
  defaultValue: 'day' | 'year',
  { required }: { required?: true } = {},
): SelectField => {
  const field = datePrecisionField(defaultValue, { required, width: '100%' })
  return {
    ...field,
    admin: { components: drawnElsewhere, disabled: { bulkEdit: true } },
  } as SelectField
}
