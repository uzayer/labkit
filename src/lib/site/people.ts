import type { TeamRoleGroup } from '@labkit/core'

import type { Team, TeamRole } from '@/payload-types'

/**
 * The People page's groups, in page order. A Team Member's `role` alone decides
 * their group (ADR-0002), through the group that role has under Lab roles: edit
 * the titles or order here to suit the Lab.
 */
const PEOPLE_GROUPS: { title: string; group: TeamRoleGroup }[] = [
  { title: 'Leadership', group: 'lead' },
  { title: 'Faculty and staff', group: 'faculty-staff' },
  { title: 'Graduate students', group: 'graduate' },
  { title: 'Undergraduate researchers', group: 'undergraduate' },
  { title: 'Collaborators', group: 'collaborators' },
  { title: 'Alumni', group: 'alumni' },
]

/** Within a group: in role order, then by surname. */
export function groupPeople(people: Team[], roles: TeamRole[]) {
  return PEOPLE_GROUPS.map(({ group, title }) => {
    const keys = roles.filter((role) => role.group === group).map((role) => role.key)
    return {
      title,
      members: people
        .filter((person) => keys.includes(person.role))
        .sort(
          (a, b) =>
            keys.indexOf(a.role) - keys.indexOf(b.role) ||
            (b.alumniYear ?? 0) - (a.alumniYear ?? 0) ||
            a.lastName.localeCompare(b.lastName),
        ),
    }
  }).filter((group) => group.members.length > 0)
}
