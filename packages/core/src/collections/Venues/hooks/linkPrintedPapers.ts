import type { CollectionAfterChangeHook } from 'payload'

/**
 * Points every paper printed with the chosen name at this venue (admin/StartVenue.tsx), then
 * closes the Review Items that asked about that name. Only papers with exactly that name and
 * no venue yet.
 */
export const linkPrintedPapers: CollectionAfterChangeHook = async ({ data, doc, req }) => {
  const printedAs = typeof data?.printedAs === 'string' ? data.printedAs.trim() : ''
  if (!printedAs) return doc
  const { payload } = req
  const asEditor = { depth: 0, overrideAccess: false, req } as const
  try {
    const hasWildcard = /[%_]/.test(printedAs)
    const { docs } = await payload.find({
      ...asEditor,
      collection: 'publications',
      pagination: false,
      select: { venueLabel: true },
      where: {
        and: [
          { venue: { exists: false } },
          hasWildcard
            ? { venueLabel: { exists: true } }
            : { venueLabel: { like: `%${printedAs}%` } },
        ],
      },
    })
    const ids = docs.filter(({ venueLabel }) => venueLabel?.trim() === printedAs).map((p) => p.id)
    const { errors } = ids.length
      ? await payload.update({
          ...asEditor,
          collection: 'publications',
          data: { venue: doc.id },
          where: { id: { in: ids } },
        })
      : { errors: [] }
    if (errors.length) throw new Error(errors.map(({ message }) => message).join(' '))

    await payload.update({
      collection: 'review-items',
      data: {
        resolution: { venue: doc.id },
        resolvedAt: new Date().toISOString(),
        status: 'accepted',
      },
      // Only admins may open these, but whoever names the venue has answered them.
      overrideAccess: true,
      req,
      where: {
        and: [
          { kind: { equals: 'unmatched-venue' } },
          { status: { equals: 'open' } },
          { value: { equals: printedAs } },
        ],
      },
    })
  } catch (err) {
    // The venue is saved by now. Failing here would make the form ask to save it again.
    payload.logger.error({ err, msg: `Could not link every paper to venue ${doc.id}` })
  }
  return doc
}
