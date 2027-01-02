import type { PayloadRequest } from 'payload'

/**
 * The groups a site lists people under, in page order. Fixed, because sites and the admin
 * are built around them: a Lab edits its roles, and each role picks one of these.
 */
export const TEAM_ROLE_GROUPS = [
  { label: 'Lead', value: 'lead' },
  { label: 'Faculty and staff', value: 'faculty-staff' },
  { label: 'Graduate', value: 'graduate' },
  { label: 'Undergraduate', value: 'undergraduate' },
  { label: 'Collaborators', value: 'collaborators' },
  { label: 'Alumni', value: 'alumni' },
] as const

export type TeamRoleGroup = (typeof TEAM_ROLE_GROUPS)[number]['value']

/**
 * The roles a new Lab starts with. From then on they are records (collections/TeamRoles).
 * A Team Member's `role` stores the `key`, which is permanent (ADR-0002): relabel freely.
 */
export const DEFAULT_TEAM_ROLES: {
  group: TeamRoleGroup
  key: string
  name: string
  order: number
}[] = [
  { key: 'director', name: 'Director', group: 'lead', order: 1 },
  { key: 'faculty', name: 'Faculty Member', group: 'faculty-staff', order: 1 },
  { key: 'postdoc', name: 'Postdoc', group: 'faculty-staff', order: 2 },
  { key: 'research-staff', name: 'Research Staff', group: 'faculty-staff', order: 3 },
  { key: 'visiting', name: 'Visiting Researcher', group: 'faculty-staff', order: 4 },
  { key: 'staff', name: 'Staff (lab manager, administration)', group: 'faculty-staff', order: 5 },
  { key: 'phd-student', name: 'PhD Student', group: 'graduate', order: 1 },
  { key: 'masters-student', name: "Master's Student", group: 'graduate', order: 2 },
  { key: 'graduate-ra', name: 'Graduate RA', group: 'graduate', order: 3 },
  { key: 'undergraduate-ra', name: 'Undergraduate RA', group: 'undergraduate', order: 1 },
  {
    key: 'interdisciplinary-collaborator',
    name: 'Interdisciplinary Collaborator',
    group: 'collaborators',
    order: 1,
  },
  { key: 'external-collaborator', name: 'External Collaborator', group: 'collaborators', order: 2 },
  { key: 'alumni', name: 'Alumni', group: 'alumni', order: 1 },
]

/** Roles LabKit itself sets or checks, so they can be renamed but not deleted or regrouped. */
export const BUILT_IN_ROLES: Record<string, string> = {
  alumni: 'LabKit uses it to tell who has left.',
  director: 'Setup gives it to the lab’s PI, and only one person can have it.',
  'external-collaborator': 'Imports give it to co-authors.',
}

export const readTeamRoles = async (req: PayloadRequest) =>
  (
    await req.payload.find({
      collection: 'team-roles',
      depth: 0,
      overrideAccess: true,
      pagination: false,
      req,
      sort: ['group', 'order'],
    })
  ).docs
