import type { CollectionConfig, Where } from 'payload'

import { anyone } from '../../access/anyone'
import { keepHistory } from '../history'
import { listTabs } from '../../admin/tabs'
import {
  asNameOrRecord,
  asPhoto,
  drawnElsewhere,
  fold,
  head,
  tip,
  titleInput,
} from '../../fields/form'
import { leaveOutField } from '../../fields/leaveOut'
import { quickStartField } from '../../fields/quickStart'
import { slugField } from '../../fields/slug'
import { relatedField } from '../../fields/related'
import { webAddress, year } from '../../fields/validate'
import { displayInWebsiteField } from '../../fields/visibility'
import { describePhoto } from '../../hooks/describePhoto'
import { hasPermission } from '../../utilities/checkPermission'
import { clearAlumniRole } from './hooks/clearAlumniRole'
import { clearEmptyIds } from './hooks/clearEmptyIds'
import { clearRepeatedAffiliation } from './hooks/clearRepeatedAffiliation'
import { composeFullName, populateFullName } from './hooks/populateFullName'
import { populateRoleLabel } from './hooks/populateRoleLabel'
import { HONORIFICS } from './honorifics'
import { readEmail } from './readEmail'
import { validateRole } from './validateRole'

const onSite: Where = { displayInWebsite: { equals: true } }

/**
 * Team - Lab members, collaborators, and alumni
 * Maps to schema.org: Person
 * OpenAlex equivalent: Author
 *
 * Admin UX: the form opens on what nearly everyone has. What few do is folded away, with
 * the IDs that only imports use. Imported co-authors far outnumber Team Members, so the list opens on the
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
    head(
      {
        name: 'photo',
        type: 'upload',
        relationTo: 'media',
        admin: { components: asPhoto('face', true) },
      },
      [
        {
          type: 'row',
          fields: [
            {
              name: 'firstName',
              type: 'text',
              required: true,
              admin: { ...titleInput, width: '38%' },
            },
            { name: 'middleName', type: 'text', admin: { ...titleInput, width: '24%' } },
            {
              name: 'lastName',
              type: 'text',
              required: true,
              admin: { ...titleInput, width: '38%' },
            },
          ],
        },
        tip('sameName', 'SameName'),
        {
          name: 'role',
          type: 'text',
          required: true,
          index: true,
          validate: validateRole(),
          admin: {
            components: {
              Cell: '@labkit/core/client#RoleCell',
              Field: '@labkit/core/client#RoleField',
            },
            description:
              'Decides the group they are listed under. Add or rename roles under Lab roles.',
          },
        },
      ],
    ),
    // Put together from the three above by populateFullName.
    { name: 'name', type: 'text', required: false, admin: { hidden: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          label: 'Job title',
          type: 'text',
          required: true,
          admin: {
            components: { afterInput: ['@labkit/core/client#TitleSuggestions'] },
            placeholder: 'Research Assistant',
            width: '70%',
          },
        },
        {
          name: 'honorific',
          label: 'Title before their name',
          type: 'select',
          options: [...HONORIFICS],
          admin: { description: 'Not shown in author lists.', width: '30%' },
        },
      ],
    },
    {
      name: 'emerging',
      label: 'New to the lab',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Lists them as an emerging researcher.',
        condition: (data) => data?.role === 'undergraduate-ra',
      },
    },
    {
      type: 'row',
      admin: { condition: (data) => data?.role === 'alumni' },
      fields: [
        {
          name: 'currentPosition',
          label: 'What they do now',
          type: 'text',
          admin: { placeholder: 'Software Engineer at Google', width: '50%' },
        },
        {
          name: 'alumniYear',
          label: 'Year they left',
          type: 'number',
          validate: year(),
          admin: { width: '20%' },
        },
        {
          name: 'alumniRole',
          label: 'What they were in the lab',
          type: 'text',
          validate: validateRole({ former: true }),
          admin: {
            components: { Field: '@labkit/core/client#FormerRoleField' },
            width: '30%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'affiliation',
          type: 'relationship',
          relationTo: 'organizations',
          admin: {
            components: asNameOrRecord({
              nameField: 'affiliationLabel',
              placeholder: 'Their university or company',
              plural: 'Organizations',
            }),
            width: '50%',
          },
        },
        {
          name: 'affiliationLabel',
          label: 'Affiliation',
          type: 'text',
          admin: { components: drawnElsewhere },
        },
        {
          name: 'email',
          type: 'email',
          access: { read: readEmail },
          admin: { placeholder: 'Shown on their page, except for alumni', width: '50%' },
        },
      ],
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
    {
      name: 'orcid',
      label: 'ORCID',
      type: 'text',
      unique: true,
      admin: {
        description: 'Linked from their page, and how an import knows a paper is theirs.',
        placeholder: '0000-0002-1825-0097',
      },
    },
    fold('Bio and research interests', [
      { name: 'bio', type: 'richText' },
      {
        name: 'researchInterests',
        type: 'text',
        hasMany: true,
        admin: { description: 'Press Enter after each one.' },
      },
    ]),
    fold(
      'Other names and IDs for imports',
      [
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
          type: 'row',
          fields: [
            {
              name: 'openalex_id',
              label: 'OpenAlex Author ID',
              type: 'text',
              unique: true,
              admin: { placeholder: 'A5023888391', width: '50%' },
            },
            {
              name: 'dblp_pid',
              label: 'DBLP PID',
              type: 'text',
              unique: true,
              admin: { placeholder: '73/10485', width: '50%' },
            },
          ],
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
      'How an import recognises this person on a paper. None of it is shown.',
    ),

    // SIDEBAR FIELDS
    displayInWebsiteField(),
    leaveOutField(
      'noPhoto',
      'They’d rather not have a photo',
      ({ displayInWebsite, photo }) => displayInWebsite && !photo,
      'sidebar',
    ),
    ...slugField('name', { fallback: composeFullName }),
    {
      name: 'startYear',
      label: 'Year they joined',
      type: 'number',
      validate: year(),
      admin: { position: 'sidebar' },
    },
    {
      name: 'seniority',
      label: 'Place in their group',
      type: 'number',
      min: 1,
      admin: {
        description:
          '1 is listed first. People can share a number. Anyone without one comes after those who have one.',
        position: 'sidebar',
        step: 1,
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
    beforeChange: [populateFullName, clearEmptyIds, clearAlumniRole, clearRepeatedAffiliation],
    afterChange: [describePhoto('photo', (name) => `Photo of ${name}`)],
    afterRead: [populateRoleLabel],
  },
  versions: keepHistory,
  authorship: false,
}

export default Team
