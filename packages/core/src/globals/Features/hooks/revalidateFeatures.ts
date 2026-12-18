import type { GlobalAfterChangeHook } from 'payload'

import { CACHE_TAGS } from '../../../utilities/cacheTags'
import { expireTag } from '../../../utilities/expireTag'

export const revalidateFeatures: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) {
    payload.logger.info('Revalidating features')
    expireTag(CACHE_TAGS.features)
  }
  return doc
}
