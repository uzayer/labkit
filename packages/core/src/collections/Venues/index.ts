import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { hasPermission } from '../../utilities/checkPermission'
import { listTabs } from '../../admin/tabs'
import { quickStartField } from '../../fields/quickStart'
import { relatedField } from '../../fields/related'
import { webAddress } from '../../fields/validate'
import { warnDuplicateVenue } from './hooks/warnDuplicateVenue'

/**
 * Venues - Lightweight lookup table for publication venues (conferences, journals)
 * Maps to schema.org: Periodical (journals), Event (conferences)
 * OpenAlex equivalent: Source
 */
const Venues: CollectionConfig = {
  slug: 'venues',
  labels: {
    singular: 'Venue',
    plural: 'Venues',
  },
  admin: {
    group: 'Library',
    useAsTitle: 'name',
    defaultColumns: ['name', 'shortName', 'type'],
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Conferences', where: [{ type: { equals: 'conference' } }] },
        { label: 'Journals', where: [{ type: { equals: 'journal' } }] },
        { label: 'No type yet', where: [{ type: { exists: false } }] },
      ]),
    },
    description: 'The conferences and journals your papers point to.',
    listSearchableFields: ['name', 'shortName'],
    pagination: { defaultLimit: 25 },
  },
  defaultSort: 'name',
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    update: hasPermission('canManageContent'),
  },
  fields: [
    quickStartField('StartVenue'),
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: { placeholder: 'ACM CHI Conference on Human Factors in Computing Systems' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'shortName',
          type: 'text',
          admin: { description: 'Printed beside papers.', placeholder: 'CHI', width: '50%' },
        },
        {
          name: 'type',
          type: 'select',
          options: [
            { label: 'Conference', value: 'conference' },
            { label: 'Journal', value: 'journal' },
            { label: 'Workshop', value: 'workshop' },
            { label: 'Book Series', value: 'book-series' },
            { label: 'Other', value: 'other' },
          ],
          admin: { width: '50%' },
        },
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
      type: 'collapsible',
      label: 'For imports',
      admin: {
        description: 'How an import recognises this venue on a paper.',
        initCollapsed: true,
      },
      fields: [
        {
          name: 'alternateNames',
          label: 'Other names',
          type: 'text',
          hasMany: true,
          admin: { description: 'Like the full title of the proceedings.' },
        },
        {
          name: 'issn',
          label: 'ISSN',
          type: 'text',
          hasMany: true,
          index: true,
          admin: { description: 'Print and online editions often have one each.' },
        },
        { name: 'publisher', type: 'relationship', relationTo: 'organizations' },
        {
          name: 'wikidata_id',
          label: 'Wikidata ID',
          type: 'text',
          admin: { placeholder: 'Q123456' },
        },
        { name: 'openalex_id', label: 'OpenAlex ID', type: 'text', unique: true },
      ],
    },
    relatedField({
      name: 'publications',
      collection: 'publications',
      on: 'venue',
      columns: ['title', 'year'],
    }),
  ],
  hooks: {
    beforeChange: [warnDuplicateVenue],
  },
  // No versions - simple lookup table
  versions: false,
  authorship: false,
}

export default Venues
