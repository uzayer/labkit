import type { CollectionBeforeChangeHook } from 'payload'
import type { Team } from '../../../types'

const UNIQUE_IDS = ['orcid', 'openalex_id', 'dblp_pid'] as const

/** "" is a value to a unique index, so two people without an ID would collide on it. */
export const clearEmptyIds: CollectionBeforeChangeHook<Team> = ({ data }) => {
  for (const id of UNIQUE_IDS) if (data?.[id] === '') data[id] = undefined
  return data
}
