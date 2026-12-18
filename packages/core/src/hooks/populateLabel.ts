import type { CollectionBeforeChangeHook, CollectionSlug } from 'payload'

const idOf = (value: unknown) =>
  value && typeof value === 'object' ? (value as { id?: unknown }).id : value

/**
 * Fills a label (`venueLabel`, `funderLabel`…) from the record chosen beside it: its short
 * name, or its name. A label someone typed is kept. When only the chosen record changes,
 * the label follows it, or the site would go on naming the old one.
 */
export const populateLabel =
  (relation: string, label: string, relationTo: CollectionSlug): CollectionBeforeChangeHook =>
  async ({ data, operation, originalDoc, req }) => {
    const before = operation === 'update' ? originalDoc : undefined
    const now = { ...before, ...data }
    const id = idOf(now[relation])
    if (!id) return data

    const chosenChanged = Boolean(before) && idOf(before?.[relation]) !== id
    const labelTyped = now[label] && now[label] !== before?.[label]
    if (labelTyped || (now[label] && !chosenChanged)) return data

    try {
      const doc = (await req.payload.findByID({
        collection: relationTo,
        id: id as string,
        depth: 0,
        overrideAccess: true,
        req,
      })) as { name?: string; shortName?: string | null }
      data[label] = doc.shortName || doc.name
    } catch (err) {
      req.payload.logger.error({ err, msg: `Could not fill in ${label}` })
    }
    return data
  }
