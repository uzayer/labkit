import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { hasPermission } from '../../utilities/checkPermission'
import { provenanceFields } from '../../fields/provenance'
import { listTabs } from '../../admin/tabs'
import { quickStartField } from '../../fields/quickStart'
import { relatedField } from '../../fields/related'
import { webAddress } from '../../fields/validate'
import { warnDuplicateOrganization } from './hooks/warnDuplicateOrganization'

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
    { name: 'name', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        {
          name: 'shortName',
          type: 'text',
          admin: { placeholder: 'NSF', width: '33%' },
        },
        {
          name: 'type',
          type: 'select',
          options: [
            { label: 'University', value: 'university' },
            { label: 'Research Institute', value: 'research-institute' },
            { label: 'Funding Agency', value: 'funding-agency' },
            { label: 'Company', value: 'company' },
            { label: 'Government', value: 'government' },
            // ROR types LabKit lacked: hospitals and NGOs (BRAC is one).
            { label: 'Healthcare', value: 'healthcare' },
            { label: 'Nonprofit', value: 'nonprofit' },
            { label: 'Publisher', value: 'publisher' },
            { label: 'Other', value: 'other' },
          ],
          admin: { width: '33%' },
        },
        { name: 'country', type: 'text', admin: { width: '33%' } },
      ],
    },
    {
      name: 'url',
      label: 'Website',
      type: 'text',
      validate: webAddress(),
      admin: { placeholder: 'https://' },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'For the partner strip. An SVG or a see-through PNG looks best.' },
    },
    {
      type: 'collapsible',
      label: 'For imports',
      admin: {
        description: 'How an import recognises this organization.',
        initCollapsed: true,
      },
      fields: [
        { name: 'alternateNames', label: 'Other names', type: 'text', hasMany: true },
        {
          name: 'ror_id',
          label: 'ROR ID',
          type: 'text',
          unique: true,
          admin: { placeholder: 'https://ror.org/05wdbfp45' },
        },
        { name: 'openalex_id', label: 'OpenAlex ID', type: 'text', unique: true },
      ],
    },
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
  },
  // No versions - simple lookup table
  versions: false,
  authorship: false,
}

export default Organizations
