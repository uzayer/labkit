import type { CollectionAfterChangeHook } from 'payload'

/**
 * Describes a portrait or a logo by the record it is on, where nobody has. The form uploads
 * the file before there is a name to describe it with.
 */
export const describePhoto =
  (field: string, describe: (name: string) => string): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, req }) => {
    const photo = doc[field]
    const id = photo && typeof photo === 'object' ? photo.id : photo
    if (!id || !doc.name) return doc
    const prevPhoto = previousDoc?.[field]
    const prevId = prevPhoto && typeof prevPhoto === 'object' ? prevPhoto.id : prevPhoto
    if (prevId === id && previousDoc?.name === doc.name) return doc
    try {
      const media = await req.payload.findByID({
        collection: 'media',
        id,
        depth: 0,
        disableErrors: true,
        overrideAccess: true,
        req,
      })
      if (media && !media.alt) {
        await req.payload.update({
          collection: 'media',
          id,
          data: { alt: describe(doc.name) },
          depth: 0,
          overrideAccess: true,
          req,
        })
      }
    } catch (err) {
      // The record itself has saved. A missing description isn't worth failing it for.
      req.payload.logger.error({ err, msg: 'Could not describe a photo' })
    }
    return doc
  }
