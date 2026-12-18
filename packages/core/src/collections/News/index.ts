import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { selectDatePrecision } from '../../hooks/selectDatePrecision'
import { keepHistory } from '../history'
import { hasPermission } from '../../utilities/checkPermission'
import { quickStartField } from '../../fields/quickStart'
import { slugField } from '../../fields/slug'
import { provenanceFields } from '../../fields/provenance'
import { dateTextField, exactnessField } from '../../fields/dateText'
import { asChoices, asPhoto, head, asTitle } from '../../fields/form'
import { webAddress } from '../../fields/validate'
import { listTabs } from '../../admin/tabs'

/**
 * News - The Lab's dated announcements: papers accepted, events held,
 * community work. Backs `/news` and `/news/[slug]` (ADR-0002).
 * Maps to schema.org: NewsArticle / Event
 *
 * Deliberately lean — a title, a date, a paragraph. Not a blog: `Posts` stays
 * the template's long-form collection and is not used for this.
 */
const News: CollectionConfig = {
  slug: 'news',
  labels: {
    singular: 'News Item',
    plural: 'News',
  },
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  admin: {
    group: 'Content',
    useAsTitle: 'title',
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Academic', where: [{ type: { equals: 'academic' } }] },
        { label: 'Events', where: [{ type: { equals: 'event' } }] },
        { label: 'Community', where: [{ type: { equals: 'community' } }] },
        { label: 'No photo', where: [{ photo: { exists: false } }] },
      ]),
    },
    defaultColumns: ['title', 'date', 'type', 'photo'],
    pagination: { defaultLimit: 25 },
    useAsThumbnail: 'photo',
  },
  defaultSort: '-date',
  fields: [
    quickStartField('StartNews'),
    head(
      {
        name: 'photo',
        type: 'upload',
        relationTo: 'media',
        admin: { components: asPhoto('wide') },
      },
      [
        { name: 'title', type: 'text', required: true, admin: asTitle },
        dateTextField({ name: 'date', index: true, required: true }),
        // Still `day` for an import or the API. In the form, the date box sets it.
        exactnessField('day', { required: true }),
        {
          name: 'type',
          type: 'select',
          required: true,
          index: true,
          options: [
            { label: 'Academic', value: 'academic' },
            { label: 'Event', value: 'event' },
            { label: 'Community', value: 'community' },
          ],
          admin: { components: asChoices },
        },
      ],
    ),
    {
      name: 'description',
      type: 'textarea',
      required: true,
      admin: { rows: 4 },
    },
    {
      name: 'url',
      label: 'Link',
      type: 'text',
      validate: webAddress(),
      admin: {
        description: 'The announcement, event page or press coverage.',
        placeholder: 'https://',
      },
    },

    // SIDEBAR
    ...slugField(),
    provenanceFields(),
  ],
  hooks: { beforeOperation: [selectDatePrecision] },
  versions: keepHistory,
  authorship: false,
}

export default News
