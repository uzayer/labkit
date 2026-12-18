import type { CollectionAfterChangeHook } from 'payload'

/**
 * Adds a new award to the paper it was started from (admin/StartAward.tsx). The paper holds
 * the link, so it can only be made once the award exists.
 */
export const linkWinningPaper: CollectionAfterChangeHook = async ({ data, doc, req }) => {
  const id = data?.wonByPaper
  if (!id) return doc
  const asEditor = { collection: 'publications', depth: 0, id, overrideAccess: false, req } as const
  try {
    const { awards } = await req.payload.findByID({ ...asEditor, select: { awards: true } })
    const ids = (awards ?? []).map((award) => (typeof award === 'object' ? award.id : award))
    if (!ids.includes(doc.id)) {
      await req.payload.update({ ...asEditor, data: { awards: [...ids, doc.id] } })
    }
  } catch (err) {
    // The award is saved by now. Failing here would make the form ask to save it again.
    req.payload.logger.error({ err, msg: `Could not add award ${doc.id} to publication ${id}` })
  }
  return doc
}
