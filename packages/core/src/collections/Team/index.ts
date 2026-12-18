import type { CollectionConfig, Where } from 'payload'

import { anyone } from '../../access/anyone'
import { keepHistory } from '../history'
import { listTabs } from '../../admin/tabs'
import { quickStartField } from '../../fields/quickStart'
import { slugField } from '../../fields/slug'
import { relatedField } from '../../fields/related'
import { webAddress, year } from '../../fields/validate'
import { displayInWebsiteField } from '../../fields/visibility'
import { hasPermission } from '../../utilities/checkPermission'
import { clearAlumniRole } from './hooks/clearAlumniRole'
import { clearEmptyIds } from './hooks/clearEmptyIds'
import { composeFullName, populateFullName } from './hooks/populateFullName'
import { populateRoleLabel } from './hooks/populateRoleLabel'
import { ALUMNI_ROLES, TEAM_ROLES } from './roles'

const onSite: Where = { displayInWebsite: { equals: true } }

/**
 * Team - Lab members, collaborators, and alumni
 * Maps to schema.org: Person
 * OpenAlex equivalent: Author
 *
 * Admin UX: the first tab is the person's page on the site. IDs that only imports use are
 * on the second. Imported co-authors far outnumber Team Members, so the list opens on the
 * people who are on the site.
 */
const Team: CollectionConfig = {
  slug: 'team',
  labels: {
    singular: 'Person',
    plural: 'People',
  },
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  defaultSort: ['-displayInWebsite', 'name'],
  admin: {
    components: {
      beforeListTable: listTabs([
        { label: 'On the site', where: [onSite], isDefault: true },
        { label: 'Current', where: [onSite, { role: { not_equals: 'alumni' } }] },
        { label: 'Alumni', where: [onSite, { role: { equals: 'alumni' } }] },
        { label: 'No photo', where: [onSite, { photo: { exists: false } }] },
        { label: 'Hidden', where: [{ displayInWebsite: { not_equals: true } }] },
        { label: 'Everyone' },
      ]),
    },
    defaultColumns: ['name', 'photo', 'role', 'title'],
    description: 'Lab members and alumni. Co-authors from imports are kept here too, hidden.',
    listSearchableFields: ['name', 'title', 'email'],
    pagination: { defaultLimit: 100 },
    useAsThumbnail: 'photo',
    useAsTitle: 'name',
    group: 'Content',
  },
  fields: [
    quickStartField('AddByOrcid'),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Profile',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'firstName', type: 'text', required: true, admin: { width: '33%' } },
                { name: 'middleName', type: 'text', admin: { width: '33%' } },
                { name: 'lastName', type: 'text', required: true, admin: { width: '33%' } },
              ],
            },
            // Put together from the three above by populateFullName.
            { name: 'name', type: 'text', required: false, admin: { hidden: true } },
            {
              name: 'title',
              label: 'Job title',
              type: 'text',
              required: true,
              admin: { placeholder: 'Research Assistant' },
            },
            { name: 'photo', type: 'upload', relationTo: 'media' },
            {
              type: 'row',
              fields: [
                {
                  name: 'affiliation',
                  type: 'relationship',
                  relationTo: 'organizations',
                  admin: { description: 'Their university or company.', width: '50%' },
                },
                {
                  name: 'affiliationLabel',
                  label: 'Affiliation as printed',
                  type: 'text',
                  admin: {
                    description: 'Only to print something else, like a department.',
                    width: '50%',
                  },
                },
              ],
            },
            { name: 'bio', type: 'richText' },
            {
              name: 'researchInterests',
              type: 'text',
              hasMany: true,
              admin: { description: 'Press Enter after each one.' },
            },
            {
              name: 'email',
              type: 'email',
              admin: { description: 'Shown on their page.' },
            },
            {
              name: 'socials',
              label: 'Links',
              type: 'array',
              labels: { singular: 'Link', plural: 'Links' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'platform',
                      type: 'select',
                      required: true,
                      options: [
                        { label: 'Google Scholar', value: 'google-scholar' },
                        { label: 'LinkedIn', value: 'linkedin' },
                        { label: 'Personal Website', value: 'website' },
                        { label: 'X (Twitter)', value: 'x' },
                        { label: 'GitHub', value: 'github' },
                      ],
                      admin: { width: '40%' },
                    },
                    {
                      name: 'url',
                      label: 'URL',
                      type: 'text',
                      required: true,
                      validate: webAddress({ required: true }),
                      admin: { placeholder: 'https://', width: '60%' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'IDs for imports',
          description: 'How an import recognises this person on a paper. None of it is shown.',
          fields: [
            {
              name: 'alternateNames',
              label: 'Other spellings of their name',
              type: 'text',
              hasMany: true,
              admin: {
                description:
                  'As printed on papers, like "N. Ahmed". A match counts as this person, so add only spellings that can’t be anyone else.',
              },
            },
            {
              name: 'orcid',
              label: 'ORCID',
              type: 'text',
              unique: true,
              admin: { placeholder: '0000-0002-1825-0097' },
            },
            {
              name: 'openalex_id',
              label: 'OpenAlex Author ID',
              type: 'text',
              unique: true,
              admin: { placeholder: 'A5023888391' },
            },
            {
              name: 'dblp_pid',
              label: 'DBLP PID',
              type: 'text',
              unique: true,
              admin: { placeholder: '73/10485' },
            },
            {
              name: 'source',
              label: 'Added by',
              type: 'select',
              index: true,
              defaultValue: 'manual',
              options: [
                { label: 'Someone in the lab', value: 'manual' },
                { label: 'An import', value: 'import' },
              ],
              admin: { readOnly: true },
            },
          ],
        },
      ],
    },

    // SIDEBAR FIELDS
    {
      name: 'role',
      type: 'select',
      required: true,
      index: true,
      options: [...TEAM_ROLES],
      admin: {
        description: 'Decides the group they are listed under.',
        position: 'sidebar',
      },
    },
    displayInWebsiteField(),
    ...slugField('name', { fallback: composeFullName }),
    {
      name: 'emerging',
      label: 'New to the lab',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Lists them as an emerging researcher.',
        position: 'sidebar',
        condition: (data) => data?.role === 'undergraduate-ra',
      },
    },
    {
      name: 'onLeave',
      type: 'select',
      options: [
        { label: 'Study leave', value: 'study' },
        { label: 'Professional leave', value: 'professional' },
      ],
      admin: {
        position: 'sidebar',
        condition: (data) => data?.role !== 'alumni',
      },
    },
    {
      name: 'alumniRole',
      label: 'What they were in the lab',
      type: 'select',
      options: [...ALUMNI_ROLES],
      admin: {
        position: 'sidebar',
        condition: (data) => data?.role === 'alumni',
      },
    },
    {
      name: 'startYear',
      label: 'Year they joined',
      type: 'number',
      validate: year(),
      admin: { position: 'sidebar' },
    },
    {
      name: 'alumniYear',
      label: 'Year they left',
      type: 'number',
      validate: year(),
      admin: {
        position: 'sidebar',
        condition: (data) => data?.role === 'alumni',
      },
    },
    {
      name: 'currentPosition',
      label: 'What they do now',
      type: 'text',
      admin: {
        placeholder: 'Software Engineer at Google',
        position: 'sidebar',
        condition: (data) => data?.role === 'alumni',
      },
    },
    relatedField({
      name: 'projects',
      collection: 'projects',
      on: 'teamMembers',
      columns: ['title'],
    }),
    relatedField({
      name: 'publications',
      collection: 'publications',
      on: 'authors.teamMember',
      columns: ['title', 'year'],
    }),
    relatedField({
      name: 'grants',
      collection: 'grants',
      on: 'investigators.teamMember',
      columns: ['title'],
    }),
  ],
  hooks: {
    beforeChange: [populateFullName, clearEmptyIds, clearAlumniRole],
    afterRead: [populateRoleLabel],
  },
  versions: keepHistory,
  authorship: false,
}

export default Team
