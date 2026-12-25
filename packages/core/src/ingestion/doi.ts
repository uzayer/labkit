const DOI_PATTERN = /10\.\d{4,9}\/[^\s"'<>]+/gi
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', ')', ']', '}'])

function trimTrailingPunctuation(doi: string): string {
  let end = doi.length
  while (end > 0 && TRAILING_PUNCTUATION.has(doi[end - 1])) end--
  return doi.slice(0, end)
}

function hasTraversalSegment(doi: string): boolean {
  return doi.split('/').some((segment) => segment === '.' || segment === '..')
}

export function extractDois(text: string): string[] {
  const matches = text.match(DOI_PATTERN) ?? []
  const seen = new Set<string>()
  const dois: string[] = []

  for (const match of matches) {
    const doi = trimTrailingPunctuation(match)
    const key = doi.toLowerCase()
    if (!doi || hasTraversalSegment(doi) || seen.has(key)) continue
    seen.add(key)
    dois.push(doi)
  }

  return dois
}
