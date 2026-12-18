import type { CollectionAfterChangeHook } from 'payload'

import type { Project } from '../../../types'
import { CACHE_TAGS } from '../../../utilities/cacheTags'
import { expireTag } from '../../../utilities/expireTag'

/**
 * Revalidates by tag only: which routes show a Project is the site's business,
 * so the site tags its own cached reads and revalidates its own paths.
 */
export const revalidateProject: CollectionAfterChangeHook<Project> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  // A draft that was never published isn't on the site, so nothing to refresh.
  if (doc._status !== 'published' && previousDoc?._status !== 'published') {
    return doc
  }

  payload.logger.info(`Revalidating project ${doc.slug}`)
  expireTag(CACHE_TAGS.projects)
  if (doc.slug) expireTag(CACHE_TAGS.project(doc.slug))
  if (previousDoc?.slug && previousDoc.slug !== doc.slug) {
    expireTag(CACHE_TAGS.project(previousDoc.slug))
  }

  return doc
}
