import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { keepHistory } from '../history'
import { hasPermission } from '../../utilities/checkPermission'
import { asTitle } from '../../fields/form'
import { slugField } from '../../fields/slug'
import { relatedField } from '../../fields/related'
import { featuredField } from '../../fields/visibility'

const ResearchThemes: CollectionConfig = {
  slug: 'research-themes',
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  admin: {
    defaultColumns: ['title', 'shortDescription', 'updatedAt'],
    pagination: { defaultLimit: 25 },
    useAsTitle: 'title',
    group: 'Library',
  },
  fields: [
    { name: 'title', type: 'text', required: true, admin: asTitle },
    {
      name: 'shortDescription',
      type: 'textarea',
      maxLength: 500,
      admin: { description: 'A sentence or two, for the list of themes.' },
    },
    {
      name: 'body',
      label: 'About this theme',
      type: 'richText',
      admin: {
        description: 'Its own page: what it covers and why the lab works on it.',
      },
    },

    // SIDEBAR
    featuredField({ index: true }),
    ...slugField(),
    {
      name: 'icon',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Optional icon for visual display in grid or blocks',
        // Hidden: the site draws theme icons from a fixed per-slug icon set, not
        // this upload. Kept in the schema (frozen) — unhide if the frontend reads it.
        hidden: true,
      },
    },
    relatedField({ name: 'projects', collection: 'projects', on: 'themes', columns: ['title'] }),
    relatedField({
      name: 'publications',
      collection: 'publications',
      on: 'themes',
      columns: ['title', 'year'],
    }),
    relatedField({ name: 'grants', collection: 'grants', on: 'themes', columns: ['title'] }),
  ],
  versions: keepHistory,
  authorship: false,
}

export default ResearchThemes
