import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { asChoices, titleInput } from '../../fields/form'
import { hasPermission } from '../../utilities/checkPermission'
import { TEAM_ROLE_GROUPS } from '../Team/roles'
import { keepRoleInUse } from './hooks/keepRoleInUse'
import { prepareRole } from './hooks/prepareRole'

/**
 * Lab roles - what people can be in the Lab (Director, Graduate RA, …). Not `roles`, which are
 * dashboard permissions. `team.role` stores a role's `key` rather than a relationship, so a
 * person can be read, filtered and imported without looking the role up.
 */
const TeamRoles: CollectionConfig = {
  slug: 'team-roles',
  labels: { singular: 'Lab role', plural: 'Lab roles' },
  admin: {
    group: 'Library',
    useAsTitle: 'name',
    defaultColumns: ['name', 'group', 'order'],
    description: 'What people can be in the lab, and the group each role is listed under.',
    listSearchableFields: ['name'],
    pagination: { defaultLimit: 50 },
  },
  defaultSort: ['group', 'order'],
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    update: hasPermission('canManageContent'),
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: { ...titleInput, placeholder: 'Research Engineer' },
    },
    {
      name: 'group',
      type: 'select',
      required: true,
      options: [...TEAM_ROLE_GROUPS],
      admin: { components: asChoices, description: 'Where people with this role are listed.' },
    },
    {
      name: 'order',
      type: 'number',
      admin: { description: 'Lower numbers come first in the group. Left empty, it goes last.' },
    },
    {
      name: 'key',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        description: 'Made from the first name and never changed. People store it as their role.',
        hidden: true,
      },
    },
  ],
  hooks: {
    beforeChange: [prepareRole],
    beforeDelete: [keepRoleInUse],
  },
  versions: false,
  authorship: false,
}

export default TeamRoles
