import type { Payload } from 'payload'

import { DEFAULT_TEAM_ROLES } from '../collections/Team/roles'

/** A migrated database has the starting roles already. One made by dev push gets them here. */
export async function initializeTeamRoles(payload: Payload): Promise<void> {
  const { totalDocs } = await payload.count({ collection: 'team-roles', overrideAccess: true })
  if (totalDocs) return
  for (const data of DEFAULT_TEAM_ROLES) {
    await payload.create({ collection: 'team-roles', data, overrideAccess: true })
  }
}
