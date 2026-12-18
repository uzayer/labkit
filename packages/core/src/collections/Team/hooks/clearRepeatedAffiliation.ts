import type { CollectionBeforeChangeHook } from 'payload'
import type { Team } from '../../../types'

const idOf = (value: Team['affiliation']) => (value && typeof value === 'object' ? value.id : value)

/**
 * `affiliationLabel` is for printing something other than the Organization's name. A copy of
 * that name would go on being printed after someone chose another Organization, so a label
 * that only repeats the chosen one, or the one before it, is dropped.
 */
export const clearRepeatedAffiliation: CollectionBeforeChangeHook<Team> = async ({
  data,
  originalDoc,
  req,
}) => {
  const now = { ...originalDoc, ...data }
  const label = now.affiliationLabel?.trim()
  if (!label) {
    // "" would print as a blank affiliation.
    if (now.affiliationLabel === '') data.affiliationLabel = null
    return data
  }
  const chosen = idOf(now.affiliation)
  if (!chosen) return data

  const { docs } = await req.payload.find({
    collection: 'organizations',
    where: { id: { in: [chosen, idOf(originalDoc?.affiliation)].filter(Boolean) } },
    depth: 0,
    limit: 2,
    overrideAccess: true,
    req,
  })
  if (docs.some(({ name, shortName }) => label === name || label === shortName)) {
    data.affiliationLabel = null
  }
  return data
}
