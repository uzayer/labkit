import type { CollectionBeforeChangeHook } from 'payload'
import type { Publication } from '../../../types'

const UNIQUE_IDS = ['doi', 'openalex_id'] as const

/** "" is a value to a unique index, so two papers without a DOI would collide on it. */
export const clearEmptyIds: CollectionBeforeChangeHook<Publication> = ({ data }) => {
  for (const id of UNIQUE_IDS) if (data?.[id] === '') data[id] = undefined
  return data
}
