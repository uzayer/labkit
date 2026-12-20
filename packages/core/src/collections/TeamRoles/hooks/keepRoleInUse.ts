import { APIError, type CollectionBeforeDeleteHook } from 'payload'

import { BUILT_IN_ROLES } from '../../Team/roles'

/** Deleting a role would leave its people in no group, so they get another one first. */
export const keepRoleInUse: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const role = await req.payload.findByID({
    collection: 'team-roles',
    id,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const reason = BUILT_IN_ROLES[role.key ?? '']
  if (reason) throw new APIError(`${role.name} can’t be deleted. ${reason}`, 409)

  const { totalDocs } = await req.payload.count({
    collection: 'team',
    overrideAccess: true,
    req,
    where: { or: [{ role: { equals: role.key } }, { alumniRole: { equals: role.key } }] },
  })
  if (totalDocs) {
    throw new APIError(
      `${totalDocs} ${totalDocs === 1 ? 'person has' : 'people have'} the role ${role.name}. Give them another one first.`,
      409,
    )
  }
}
