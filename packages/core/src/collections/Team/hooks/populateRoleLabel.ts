import type { CollectionAfterReadHook } from 'payload'
import type { Team } from '../../../types'
import { readTeamRoles } from '../roles'

/** Adds the role's name. One read of the roles serves every person in the request. */
export const populateRoleLabel: CollectionAfterReadHook<Team> = async ({ context, doc, req }) => {
  if (!doc.role) return doc

  context.teamRoleNames ??= readTeamRoles(req).then(
    (roles) => new Map(roles.map(({ key, name }) => [key, name])),
  )
  const names = (await context.teamRoleNames) as Map<string | null | undefined, string>
  return { ...doc, roleLabel: names.get(doc.role) ?? doc.role }
}
