import type { CollectionAfterChangeHook } from 'payload'

import type { Grant } from '../../../types'
import { CACHE_TAGS } from '../../../utilities/cacheTags'
import { expireTag } from '../../../utilities/expireTag'

/** Revalidates by tag only; see revalidateProject. */
export const revalidateGrant: CollectionAfterChangeHook<Grant> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    payload.logger.info(`Revalidating grant ${doc.slug}`)
    expireTag(CACHE_TAGS.grants)
    if (doc.slug) expireTag(CACHE_TAGS.grant(doc.slug))
    if (previousDoc?.slug && previousDoc.slug !== doc.slug) {
      expireTag(CACHE_TAGS.grant(previousDoc.slug))
    }
  }

  return doc
}
