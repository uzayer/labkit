import type { Where } from 'payload'

/** A paper a visitor can read about but not open. */
export const withoutLink: Where[] = [
  { displayInWebsite: { not_equals: false } },
  { doi: { exists: false } },
  { externalUrl: { exists: false } },
  { 'pdf.link': { exists: false } },
  { 'pdf.upload': { exists: false } },
]
