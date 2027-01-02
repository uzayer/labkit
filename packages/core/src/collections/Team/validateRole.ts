import type { PayloadRequest, TextFieldSingleValidation } from 'payload'

import { readTeamRoles } from './roles'

/**
 * A site presents one person as the PI, so the `director` role takes one person, hidden or
 * not. A Lab with several leads adds another role to the same group.
 */
const directorTaken = async (req: PayloadRequest, id?: number | string) => {
  const { docs } = await req.payload.find({
    collection: 'team',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    select: { name: true },
    where: {
      and: [{ role: { equals: 'director' } }, ...(id ? [{ id: { not_equals: id } }] : [])],
    },
  })
  return docs[0]
}

/** `role` holds a Lab role's key. Someone who has left keeps `alumni`, so that isn't a former role. */
export const validateRole =
  ({ former = false } = {}): TextFieldSingleValidation =>
  async (value, { id, req }) => {
    if (!value) return former || 'Choose a role.'
    const roles = await readTeamRoles(req)
    const keys = roles.flatMap(({ key }) => (key && !(former && key === 'alumni') ? key : []))
    if (!keys.includes(value)) {
      return `No role has the key "${value}". Use one of: ${keys.join(', ')}.`
    }
    const holder = !former && value === 'director' && (await directorTaken(req, id))
    if (!holder) return true
    const roleName = roles.find(({ key }) => key === value)?.name
    return `${holder.name} is already the ${roleName}, and only one person can be. Change their role first.`
  }
