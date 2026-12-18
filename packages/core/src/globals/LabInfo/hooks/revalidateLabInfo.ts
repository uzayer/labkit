import type { GlobalAfterChangeHook } from 'payload'

import { CACHE_TAGS } from '../../../utilities/cacheTags'
import { expireTag } from '../../../utilities/expireTag'

export const revalidateLabInfo: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) {
    payload.logger.info('Revalidating lab-info')
    expireTag(CACHE_TAGS.labInfo)
  }
  return doc
}
