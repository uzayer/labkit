import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { keepHistory } from '../history'
import { isAdminHidden } from '../../access/isAdmin'
import { listTabs } from '../../admin/tabs'
import { personRow, personRowLabel } from '../../fields/person'
import { provenanceFields } from '../../fields/provenance'
import { relatedField } from '../../fields/related'
import { webAddress, year } from '../../fields/validate'
import { displayInWebsiteField, featuredField } from '../../fields/visibility'
import { populateLabel } from '../../hooks/populateLabel'
import { PUBLICATION_TYPE_OPTIONS } from '../../publicationTypes'
import { hasPermission } from '../../utilities/checkPermission'
import { clearEmptyIds } from './hooks/clearEmptyIds'
import { populateAuthorPosition } from './hooks/populateAuthorPosition'
import { withoutLink } from './withoutLink'

/**
 * Publications - Academic papers, articles, and other scholarly works
 * Maps to schema.org per `type` (see `publicationTypes.ts`): ScholarlyArticle, Chapter, Thesis, Dataset, …
 * OpenAlex equivalent: Work
 *
 * Admin UX, most needed first: a new paper starts from its DOI (AddByDoi), the first tab
 * holds what a reader sees, the second where to find it, and the third the citation
 * details that an import fills in and hardly anyone types.
 *
 * Tabs are unnamed, so moving a field between them does not change its data path.
 */
const Publications: CollectionConfig = {
  slug: 'publications',
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  defaultSort: ['-year', '-publicationDate'],
  admin: {
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'No DOI, link or PDF', where: withoutLink },
        { label: 'On the home page', where: [{ featured: { equals: true } }] },
        { label: 'Hidden', where: [{ displayInWebsite: { equals: false } }] },
      ]),
    },
    defaultColumns: ['title', 'year', 'venueLabel', 'type', 'displayInWebsite'],
    listSearchableFields: ['title', 'doi', 'venueLabel'],
    pagination: { defaultLimit: 25 },
    useAsTitle: 'title',
    group: 'Content',
  },
  fields: [
    {
      name: 'addByDoi',
      type: 'ui',
      admin: {
        components: { Field: '@labkit/core/client#AddByDoi' },
        condition: (_data, _siblingData, { operation }) => operation === 'create',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Paper',
          fields: [
            {
              // A textarea, because most titles are too long to read in one line.
              name: 'title',
              type: 'textarea',
              required: true,
              admin: { rows: 2 },
              hooks: {
                beforeValidate: [
                  ({ value }) =>
                    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value,
                ],
              },
            },
            {
              name: 'authors',
              label: 'Authors',
              type: 'array',
              minRows: 1,
              required: true,
              labels: { singular: 'Author', plural: 'Authors' },
              fields: [
                personRow('customAuthor'),
                { name: 'authorPosition', type: 'number', min: 1, admin: { hidden: true } },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'isCoFirst',
                      label: 'Co-first author',
                      type: 'checkbox',
                      defaultValue: false,
                    },
                    {
                      name: 'isCorresponding',
                      label: 'Corresponding author',
                      type: 'checkbox',
                      defaultValue: false,
                    },
                  ],
                },
              ],
              admin: {
                components: { RowLabel: personRowLabel('customAuthor') },
                description: 'In the order printed on the paper. Drag to reorder.',
                initCollapsed: true,
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'year',
                  type: 'number',
                  required: true,
                  index: true,
                  validate: year({ required: true }),
                  admin: { width: '25%' },
                },
                {
                  name: 'type',
                  type: 'select',
                  index: true,
                  options: PUBLICATION_TYPE_OPTIONS,
                  admin: { width: '40%' },
                },
                {
                  name: 'status',
                  type: 'select',
                  required: true,
                  defaultValue: 'published',
                  options: [
                    { label: 'Published', value: 'published' },
                    { label: 'Accepted/In Press', value: 'accepted-in-press' },
                    { label: 'Submitted', value: 'submitted' },
                    { label: 'Preprint', value: 'preprint' },
                  ],
                  admin: { width: '35%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'venue',
                  type: 'relationship',
                  relationTo: 'venues',
                  admin: { description: 'The conference or journal.', width: '50%' },
                },
                {
                  name: 'venueLabel',
                  label: 'Venue as printed',
                  type: 'text',
                  admin: {
                    description: 'Filled in from the venue. Change it to print something else.',
                    placeholder: 'CHI 2024',
                    width: '50%',
                  },
                },
              ],
            },
            { name: 'abstract', type: 'textarea', admin: { rows: 6 } },
            {
              name: 'keywords',
              type: 'text',
              hasMany: true,
              admin: { description: 'Press Enter after each one.' },
            },
          ],
        },
        {
          label: 'Links & files',
          fields: [
            {
              name: 'doi',
              label: 'DOI',
              type: 'text',
              unique: true,
              admin: {
                description: 'The title on the site links here.',
                placeholder: '10.1145/3313831.3376778',
              },
              validate: (value: unknown) =>
                !value ||
                (typeof value === 'string' && /^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(value)) ||
                'That isn’t a DOI. It starts with 10. and has a slash, like 10.1145/3313831.3376778.',
            },
            {
              name: 'externalUrl',
              label: 'Other link',
              type: 'text',
              validate: webAddress(),
              admin: {
                description: 'Where to read it when there is no DOI.',
                placeholder: 'https://',
              },
            },
            {
              name: 'pdf',
              type: 'group',
              label: 'PDF',
              admin: { hideGutter: true },
              fields: [
                {
                  name: 'type',
                  label: false,
                  type: 'radio',
                  options: [
                    { label: 'Upload a file', value: 'upload' },
                    { label: 'Link to one', value: 'link' },
                  ],
                  defaultValue: 'upload',
                },
                {
                  name: 'upload',
                  label: false,
                  type: 'upload',
                  relationTo: 'media',
                  admin: { condition: (_, siblingData) => siblingData?.type === 'upload' },
                },
                {
                  name: 'link',
                  label: false,
                  type: 'text',
                  validate: webAddress(),
                  admin: {
                    condition: (_, siblingData) => siblingData?.type === 'link',
                    placeholder: 'https://',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'isOpenAccess',
                  label: 'Free for anyone to read',
                  type: 'checkbox',
                  defaultValue: false,
                  admin: { width: '40%' },
                },
                {
                  name: 'license',
                  type: 'select',
                  options: [
                    { label: 'All Rights Reserved', value: 'all-rights-reserved' },
                    { label: 'CC BY', value: 'cc-by' },
                    { label: 'CC BY-SA', value: 'cc-by-sa' },
                    { label: 'CC BY-NC', value: 'cc-by-nc' },
                    { label: 'CC BY-NC-SA', value: 'cc-by-nc-sa' },
                    { label: 'CC BY-ND', value: 'cc-by-nd' },
                    { label: 'CC BY-NC-ND', value: 'cc-by-nc-nd' },
                    { label: 'CC0 (Public Domain)', value: 'cc0' },
                  ],
                  admin: { width: '60%' },
                },
              ],
            },
            {
              name: 'links',
              label: 'Code, data, slides and more',
              type: 'array',
              labels: { singular: 'Link', plural: 'Links' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'type',
                      type: 'select',
                      required: true,
                      options: [
                        { label: 'Code', value: 'code' },
                        { label: 'Data', value: 'data' },
                        { label: 'Slides', value: 'slides' },
                        { label: 'Video', value: 'video' },
                        { label: 'Poster', value: 'poster' },
                        { label: 'Supplement', value: 'supplement' },
                        { label: 'Other', value: 'other' },
                      ],
                      admin: { width: '25%' },
                    },
                    {
                      name: 'url',
                      label: 'URL',
                      type: 'text',
                      required: true,
                      validate: webAddress({ required: true }),
                      admin: { width: '45%', placeholder: 'https://' },
                    },
                    {
                      name: 'label',
                      label: 'Link text (optional)',
                      type: 'text',
                      admin: { width: '30%' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Citation details',
          description: 'An import fills these in. They are used when someone copies a citation.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'volume', type: 'text', admin: { width: '25%' } },
                { name: 'issue', type: 'text', admin: { width: '25%' } },
                { name: 'pageStart', label: 'First page', type: 'text', admin: { width: '25%' } },
                { name: 'pageEnd', label: 'Last page', type: 'text', admin: { width: '25%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'publicationDate',
                  label: 'Exact date',
                  type: 'date',
                  index: true,
                  admin: {
                    date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
                    description: 'Orders papers within a year.',
                    width: '50%',
                  },
                },
                {
                  name: 'acceptanceDate',
                  type: 'date',
                  admin: {
                    date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
                    width: '50%',
                    condition: (data) => data?.status === 'accepted-in-press',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'publisher',
                  type: 'text',
                  admin: { placeholder: 'ACM', width: '50%' },
                },
                {
                  name: 'series',
                  type: 'text',
                  admin: { placeholder: 'LNCS 12345', width: '50%' },
                },
              ],
            },
            {
              name: 'location',
              label: 'Conference location',
              type: 'text',
              admin: {
                placeholder: 'Honolulu, HI, USA',
                condition: (data) => data?.type === 'conference' || data?.type === 'workshop',
              },
            },
            {
              name: 'editor',
              type: 'text',
              admin: {
                description: 'Written as "Last, First and Last, First".',
                condition: (data) => data?.type === 'book-chapter',
              },
            },
            // DataCite IsVersionOf / Crossref is-preprint-of. Set on the preprint so the
            // published record stays the one a site lists, with its preprint as a link
            // (the `preprints` join below). Nothing is hidden automatically.
            {
              name: 'versionOf',
              label: 'Preprint of',
              type: 'relationship',
              relationTo: 'publications',
              filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
              admin: {
                description: 'If this is a preprint, the published version of the same paper.',
              },
              validate: (value: unknown, { id }: { id?: number | string }) => {
                const target =
                  value && typeof value === 'object' ? (value as { id?: unknown }).id : value
                if (target && id && target === id)
                  return 'A publication cannot be a version of itself.'
                return true
              },
            },
            {
              name: 'citationText',
              label: 'Full citation',
              type: 'text',
              admin: { description: 'Only if the generated citation is wrong.' },
            },
            // Nothing reads it: a paper is added from its DOI, or by the BibTeX importer.
            { name: 'bibtex', type: 'textarea', admin: { hidden: true } },
          ],
        },
      ],
    },

    // SIDEBAR FIELDS
    displayInWebsiteField(
      'Not the lab’s paper, or a duplicate? Untick this instead of deleting it. An import brings a deleted paper back, but leaves a hidden one alone.',
    ),
    featuredField({ index: true }),
    {
      name: 'themes',
      label: 'Research themes',
      type: 'relationship',
      relationTo: 'research-themes',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'awards',
      type: 'relationship',
      relationTo: 'awards',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    relatedField({
      name: 'preprints',
      collection: 'publications',
      on: 'versionOf',
      columns: ['title', 'year'],
    }),
    relatedField({
      name: 'projects',
      collection: 'projects',
      on: 'publications',
      columns: ['title'],
    }),
    provenanceFields(),
    {
      type: 'collapsible',
      label: 'OpenAlex data',
      admin: {
        position: 'sidebar',
        initCollapsed: true,
        // Sync bookkeeping, not something a Lab Editor acts on — admins only.
        condition: (data, _siblingData, { user }) =>
          Boolean(data?.openalex_id) && !isAdminHidden({ user }),
      },
      fields: [
        {
          name: 'openalex_id',
          label: 'OpenAlex ID',
          type: 'text',
          unique: true,
          admin: { readOnly: true },
        },
        {
          name: 'citationCount',
          type: 'number',
          admin: {
            readOnly: true,
            condition: (data) => typeof data?.citationCount === 'number',
          },
        },
        {
          name: 'citationCountUpdatedAt',
          type: 'date',
          admin: {
            readOnly: true,
            condition: (data) => Boolean(data?.citationCountUpdatedAt),
            date: { pickerAppearance: 'dayOnly' },
          },
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      clearEmptyIds,
      populateAuthorPosition,
      populateLabel('venue', 'venueLabel', 'venues'),
    ],
  },
  versions: keepHistory,
  authorship: false,
}

export default Publications
