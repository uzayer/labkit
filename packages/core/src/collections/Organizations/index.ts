import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { hasPermission } from '../../utilities/checkPermission'
import { provenanceFields } from '../../fields/provenance'
import { listTabs } from '../../admin/tabs'
import { asChoices, asPhoto, fold, head, titleInput } from '../../fields/form'
import { quickStartField } from '../../fields/quickStart'
import { relatedField } from '../../fields/related'
import { webAddress } from '../../fields/validate'
import { describePhoto } from '../../hooks/describePhoto'
import { warnDuplicateOrganization } from './hooks/warnDuplicateOrganization'
import { ORGANIZATION_TYPES } from './types'

/**
 * Organizations - Lightweight lookup table for institutions, funders, publishers
 * Maps to schema.org: Organization, ResearchOrganization, EducationalOrganization, FundingAgency
 * OpenAlex equivalent: Institution
 */
const Organizations: CollectionConfig = {
  slug: 'organizations',
  labels: {
    singular: 'Organization',
    plural: 'Organizations',
  },
  admin: {
    group: 'Library',
    useAsTitle: 'name',
    defaultColumns: ['name', 'shortName', 'type', 'country', 'logo'],
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Universities', where: [{ type: { equals: 'university' } }] },
        { label: 'Funders', where: [{ type: { equals: 'funding-agency' } }] },
        { label: 'No logo', where: [{ logo: { exists: false } }] },
      ]),
    },
    description: 'Universities, funders and partners that other records point to.',
    listSearchableFields: ['name', 'shortName'],
    pagination: { defaultLimit: 25 },
    useAsThumbnail: 'logo',
  },
  defaultSort: 'name',
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    update: hasPermission('canManageContent'),
  },
  fields: [
    quickStartField('AddByRor'),
    head(
      {
        name: 'logo',
        type: 'upload',
        relationTo: 'media',
        admin: {
          components: asPhoto('logo', true),
          description: 'An SVG or a see-through PNG looks best.',
        },
      },
      [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              admin: { ...titleInput, width: '70%' },
            },
            {
              name: 'shortName',
              type: 'text',
              admin: { ...titleInput, placeholder: 'NSF', width: '30%' },
            },
          ],
        },
        {
          name: 'type',
          type: 'select',
          options: [...ORGANIZATION_TYPES],
          admin: { components: asChoices },
        },
      ],
    ),
    {
      type: 'row',
      fields: [
        {
          name: 'country',
          type: 'text',
          admin: { placeholder: 'Bangladesh', width: '40%' },
        },
        {
          name: 'url',
          label: 'Website',
          type: 'text',
          validate: webAddress(),
          admin: { placeholder: 'https://', width: '60%' },
        },
      ],
    },
    fold(
      'Other names and IDs for imports',
      [
        {
          name: 'alternateNames',
          label: 'Other names',
          type: 'text',
          hasMany: true,
          admin: { description: 'Press Enter after each one.' },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'ror_id',
              label: 'ROR ID',
              type: 'text',
              unique: true,
              admin: { placeholder: 'https://ror.org/05wdbfp45', width: '50%' },
            },
            {
              name: 'openalex_id',
              label: 'OpenAlex ID',
              type: 'text',
              unique: true,
              admin: { width: '50%' },
            },
          ],
        },
      ],
      'How an import recognises this organization.',
    ),
    relatedField({ name: 'grants', collection: 'grants', on: 'funder', columns: ['title'] }),
    relatedField({
      name: 'teamMembers',
      label: 'People',
      collection: 'team',
      on: 'affiliation',
      columns: ['name', 'role'],
    }),
    relatedField({
      name: 'awards',
      collection: 'awards',
      on: 'organization',
      columns: ['title', 'year'],
    }),
    relatedField({ name: 'venues', collection: 'venues', on: 'publisher', columns: ['name'] }),
    provenanceFields(),
  ],
  hooks: {
    beforeChange: [warnDuplicateOrganization],
    afterChange: [describePhoto('logo', (name) => `${name} logo`)],
  },
  // No versions - simple lookup table
  versions: false,
  authorship: false,
}

export default Organizations
