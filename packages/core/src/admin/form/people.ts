// Footnote marks and affiliation numbers: "Nova Ahmed1,2*", "Bob Khan²", "Carol Roy (NSU)".
const MARKS = /\([^)]*\)|[*∗†‡§¶#✉]|\p{No}|\s*\d+(?:\s*,\s*\d+)*/gu
const AND = /\s*[,;]?\s+(?:and|&)\s+/iu
const INITIALS = /^(?:\p{Lu}\.?[\s-]*)+$/u

const tidy = (name: string) => name.replace(/\s+/g, ' ').replace(/^[\s,;]+|[\s,;]+$/g, '')

/** "Ahmed, Nova" as "Nova Ahmed". */
const turnRound = (name: string) => {
  const [last, first, ...rest] = name.split(',').map(tidy)
  return first && !rest.length ? `${first} ${last}` : name
}

/** Whether a name with one comma is "Last, First", and not two people. */
const isLastFirst = (name: string) => {
  const [last, first, ...rest] = name.split(',').map(tidy)
  if (!last || !first || rest.length) return false
  if (INITIALS.test(first)) return true
  return !/\p{Lu}\./u.test(last) && (!last.includes(' ') || !first.includes(' '))
}

/**
 * Names from a pasted author line, each as "First Last": "A. Ahmed, B. Khan and C. Roy",
 * "Ahmed, N., Khan, B.", "Ahmed, Nova and Khan, Bob", with semicolons, with numbered
 * affiliations, or one per line.
 */
export function splitNames(text: string): string[] {
  const clean = text
    .replace(MARKS, '')
    .replace(/,(\s*(?:jr|sr|ii|iii|iv)\b)/gi, '$1')
    .replace(/[\s,;]+(?:et al\.?|and others)\s*$/i, '')
    .replace(/,(?:\s*,)+/g, ',')
  const lines = clean.split('\n').map(tidy).filter(Boolean)
  // A comma inside a line is a wrapped author line, unless every surname is one word.
  const onePerLine =
    lines.length > 1 &&
    lines.every((line) => !line.includes(',') || (isLastFirst(line) && /^[^\s,]+,/.test(line)))

  let names: string[]
  if (clean.includes(';')) {
    names = clean
      .replace(/\n/g, ' ')
      .split(';')
      .flatMap((part) => ` ${part}`.split(AND))
      .map(tidy)
      .map(turnRound)
  } else if (onePerLine) {
    names = lines
      .flatMap((one) => ` ${one}`.split(AND))
      .map(tidy)
      .map(turnRound)
  } else {
    const joined = tidy(clean.replace(/\n/g, ' '))
    const byAnd = joined.split(AND).map(tidy).filter(Boolean)
    const byComma = byAnd
      .flatMap((part) => part.split(','))
      .map(tidy)
      .filter(Boolean)
    const inPairs =
      byComma.length % 2 === 0 && byComma.every((part, i) => INITIALS.test(part) === (i % 2 === 1))
    if (byAnd.every(isLastFirst)) names = byAnd.map(turnRound)
    else if (inPairs) {
      names = byComma.flatMap((part, i) => (i % 2 ? [] : [`${byComma[i + 1]} ${part}`]))
    } else names = byComma
  }
  return [...new Set(names.filter(Boolean))]
}

/** One or two letters to stand in for a face, whatever script the name is in. */
export function initials(name: string): string {
  const words = name
    .split(/\s+/)
    .filter((word) => /\p{L}/u.test(word) && !/^(jr|sr|ii|iii|iv|dr|prof)\.?$/i.test(word))
  const first = (word = '') =>
    [...new Intl.Segmenter().segment(word.replace(/^[^\p{L}]+/u, ''))][0]?.segment ?? ''
  return (first(words[0]) + (words.length > 1 ? first(words.at(-1)) : '')).toLocaleUpperCase()
}
