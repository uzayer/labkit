/**
 * `<` and `>` end a DOI (an HTML tag may follow it), except in the older DOIs built on a
 * SICI: `…55:11<1359::AID-JCLP5>3.0.CO;2-1`. The colon inside the brackets and the
 * `3.0.CO;` after them tell that form from a tag.
 */
const DOI_SOURCE = String.raw`10\.\d{4,9}\/(?:[^\s"'<>]|<[^\s"'<>:]*:[^\s"'<>]*>(?=\d\.\d\.[a-z]{2};))+`
const DOI_PATTERN = new RegExp(DOI_SOURCE, 'gi')
const WHOLE_DOI_PATTERN = new RegExp(`^${DOI_SOURCE}$`, 'i')
/** What may stand before the DOI in a field that holds only a DOI: `doi:`, a link, or both. */
const DOI_FIELD_PREFIX = /^(?:doi:?\s*)?(?:https?:\/\/\S*|\S*\/)?$/i
/** How far back to look for the start of the link a DOI sits in. */
const LINK_LOOKBACK_CHARS = 500
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', ')', ']', '}'])

function trimTrailingPunctuation(doi: string): string {
  let end = doi.length
  while (end > 0 && TRAILING_PUNCTUATION.has(doi[end - 1])) end--
  return doi.slice(0, end)
}

function hasTraversalSegment(doi: string): boolean {
  return doi.split('/').some((segment) => segment === '.' || segment === '..')
}

/** Text copied from HTML or publisher metadata escapes the brackets of a SICI-based DOI. */
export function decodeAngleBrackets(text: string): string {
  return text.replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
}

/**
 * Drops the query string and fragment after a DOI in a link. `?` and `#` are legal in a DOI,
 * so a bare one keeps them. `before` is the text just ahead of the DOI.
 */
function dropLinkTail(doi: string, before: string): string {
  const linkStart = before.split(/[\s"'<>]/).pop() ?? ''
  if (!linkStart.includes('://') && !linkStart.endsWith('/')) return doi
  // A DOI that is itself a query value (`?id=10.1371/…&type=printable`) also ends at `&`.
  return doi.split(linkStart.includes('?') ? /[?#&]/ : /[?#]/)[0]
}

export function extractDois(text: string): string[] {
  const decoded = decodeAngleBrackets(text)
  const seen = new Set<string>()
  const dois: string[] = []

  for (const match of decoded.matchAll(DOI_PATTERN)) {
    const doi = trimTrailingPunctuation(
      dropLinkTail(
        match[0],
        decoded.slice(Math.max(0, match.index - LINK_LOOKBACK_CHARS), match.index),
      ),
    )
    const key = doi.toLowerCase()
    if (doi.endsWith('/') && doi.indexOf('/') === doi.length - 1) continue // nothing after the prefix
    if (hasTraversalSegment(doi) || seen.has(key)) continue
    seen.add(key)
    dois.push(doi)
  }

  return dois
}

/**
 * The DOI in a field that should hold nothing else (BibTeX `doi`), or undefined. Unlike
 * `extractDois` it never shortens a value it can't read: a cut DOI could name another paper.
 */
export function parseDoiField(raw: string): string | undefined {
  const field = decodeAngleBrackets(raw).trim()
  const start = field.search(/10\.\d{4,9}\//)
  if (start === -1) return undefined
  const before = field.slice(0, start)
  if (!DOI_FIELD_PREFIX.test(before)) return undefined
  const doi = dropLinkTail(field.slice(start), before)
  return WHOLE_DOI_PATTERN.test(doi) && !hasTraversalSegment(doi) ? doi : undefined
}
