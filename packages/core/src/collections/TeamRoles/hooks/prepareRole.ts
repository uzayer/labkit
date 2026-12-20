import { APIError, type CollectionBeforeChangeHook } from 'payload'

import type { TeamRole } from '../../../types'
import { BUILT_IN_ROLES, readTeamRoles } from '../../Team/roles'

const toKey = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')

/** Gives a new role its permanent key and its place, and keeps the built-in ones where they are. */
export const prepareRole: CollectionBeforeChangeHook<TeamRole> = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const others = (await readTeamRoles(req)).filter(({ id }) => id !== originalDoc?.id)
  const group = data.group ?? originalDoc?.group

  if (operation === 'create') {
    // Core's own defaults bring their key. Anyone else's is made here.
    const base = data.key || toKey(data.name ?? '') || 'role'
    const taken = new Set(others.map(({ key }) => key))
    let key = base
    for (let n = 2; taken.has(key); n++) key = `${base}-${n}`
    data.key = key
  } else {
    data.key = originalDoc?.key
  }

  if (operation === 'update' && group !== originalDoc?.group) {
    const reason = BUILT_IN_ROLES[originalDoc?.key ?? '']
    if (reason) {
      throw new APIError(`${originalDoc?.name} has to stay in its group. ${reason}`, 400)
    }
  }
  // `alumni` alone means someone has left, so a second role there would list a current person
  // as gone.
  if (group === 'alumni' && data.key !== 'alumni') {
    throw new APIError(
      'The Alumni group has one role. What someone was in the lab goes on their own page.',
      400,
    )
  }

  // Left empty, or moved to another group with the old group's number: last. On an update,
  // `data` already holds the stored values for whatever wasn't sent.
  const moved =
    operation === 'update' && group !== originalDoc?.group && data.order === originalDoc?.order
  if (moved || data.order == null) {
    data.order =
      Math.max(0, ...others.filter((role) => role.group === group).map(({ order }) => order ?? 0)) +
      1
  }
  return data
}
