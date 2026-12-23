import type { Block, CollectionConfig } from 'payload'

import {
  BlocksFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
  OrderedListFeature,
  UnorderedListFeature,
  BlockquoteFeature,
  UploadFeature,
} from '@payloadcms/richtext-lexical'

import { authenticatedOrPublished } from '../../access/authenticatedOrPublished'
import { CACHE_TAGS } from '../../utilities/cacheTags'
import { hasPermission } from '../../utilities/checkPermission'
import { expireTag } from '../../utilities/expireTag'
import { revalidateProject } from './hooks/revalidateProject'

import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { quickStartField } from '../../fields/quickStart'
import { asChoices, asFaces, asPhoto, asToggles, fold, head, asTitle } from '../../fields/form'
import { slugField } from '../../fields/slug'
import { Breadcrumb } from '@payloadcms/plugin-nested-docs/types'
import { listTabs } from '../../admin/tabs'
import { webAddress } from '../../fields/validate'
import { featuredField } from '../../fields/visibility'

export interface ProjectsOptions {
  /** Lexical blocks a Project's content can embed. The site renders them, so it supplies them. */
  contentBlocks?: Block[]
  /** Absolute admin preview URL for a Project. Without it, Projects have no preview. */
  previewURL?: (args: {
    slug: string
    breadcrumbs: Breadcrumb[] | undefined
    locale: string
  }) => string
}

export const createProjects = ({
  contentBlocks = [],
  previewURL,
}: ProjectsOptions = {}): CollectionConfig => ({
  slug: 'projects',
  labels: {
    singular: 'Project',
    plural: 'Projects',
  },
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: authenticatedOrPublished,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  admin: {
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Ongoing', where: [{ status: { equals: 'ongoing' } }] },
        { label: 'Completed', where: [{ status: { equals: 'completed' } }] },
        { label: 'On the home page', where: [{ featured: { equals: true } }] },
        { label: 'Drafts', where: [{ _status: { equals: 'draft' } }] },
      ]),
    },
    defaultColumns: ['title', 'status', 'teamMembers', 'featured', '_status'],
    pagination: { defaultLimit: 25 },
    useAsThumbnail: 'heroImage',
    group: 'Content',
    ...(previewURL && {
      livePreview: {
        url: ({ data, locale }) =>
          previewURL({
            slug: typeof data?.slug === 'string' ? data.slug : '',
            breadcrumbs: data?.breadcrumbs,
            locale: locale.code,
          }),
      },
      preview: (data, options) =>
        previewURL({
          slug: typeof data?.slug === 'string' ? data.slug : '',
          breadcrumbs: data?.breadcrumbs as Breadcrumb[],
          locale: options.locale,
        }),
    }),
    useAsTitle: 'title',
  },
  defaultSort: 'title',
  fields: [
    quickStartField('StartProject'),
    head(
      {
        name: 'heroImage',
        type: 'upload',
        relationTo: 'media',
        label: 'Main image',
        admin: { components: asPhoto('wide') },
      },
      [
        { name: 'title', type: 'text', required: true, admin: asTitle },
        {
          name: 'abstract',
          type: 'textarea',
          admin: { description: 'A short paragraph, for cards and search results.', rows: 3 },
        },
        {
          name: 'status',
          label: 'Progress',
          type: 'select',
          index: true,
          defaultValue: 'ongoing',
          options: [
            { label: 'Ongoing', value: 'ongoing' },
            { label: 'Completed', value: 'completed' },
          ],
          admin: { components: asChoices },
        },
      ],
    ),
    {
      name: 'themes',
      type: 'relationship',
      relationTo: 'research-themes',
      hasMany: true,
      admin: { components: asToggles },
    },
    {
      name: 'teamMembers',
      label: 'People',
      type: 'relationship',
      relationTo: 'team',
      hasMany: true,
      admin: { components: asFaces },
    },
    {
      name: 'publications',
      label: 'Papers',
      type: 'relationship',
      relationTo: 'publications',
      hasMany: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'grants',
          type: 'relationship',
          relationTo: 'grants',
          hasMany: true,
          admin: { width: '50%' },
        },
        {
          name: 'awards',
          type: 'relationship',
          relationTo: 'awards',
          hasMany: true,
          admin: { width: '50%' },
        },
      ],
    },
    fold('Name in your own language, website and dates', [
      {
        name: 'localName',
        type: 'text',
        label: 'Name in your own language',
        admin: { description: 'Printed large on the project card, like a name in Bengali.' },
      },
      {
        name: 'externalUrl',
        label: 'Project website',
        type: 'text',
        validate: webAddress(),
        admin: { placeholder: 'https://' },
      },
      {
        type: 'row',
        fields: [
          {
            name: 'startDate',
            type: 'date',
            index: true,
            admin: {
              width: '50%',
              date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
            },
          },
          {
            name: 'endDate',
            type: 'date',
            index: true,
            admin: {
              width: '50%',
              date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
              condition: (data) => data?.status === 'completed',
            },
          },
        ],
      },
    ]),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Write-up',
          fields: [
            {
              name: 'content',
              type: 'richText',
              label: false,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => [
                  ...rootFeatures,
                  HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
                  BlocksFeature({ blocks: contentBlocks }),
                  FixedToolbarFeature(),
                  InlineToolbarFeature(),
                  HorizontalRuleFeature(),
                  OrderedListFeature(),
                  UnorderedListFeature(),
                  BlockquoteFeature(),
                  UploadFeature({
                    collections: { media: { fields: [] } },
                  }),
                ],
              }),
            },
          ],
        },

        {
          name: 'meta',
          label: 'Search & sharing',
          description:
            'How the project looks in Google and when its link is shared. Left empty, the title and abstract are used.',
          fields: [
            OverviewField({
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
              imagePath: 'meta.image',
            }),
            MetaTitleField({ hasGenerateFn: true }),
            MetaImageField({ relationTo: 'media' }),
            MetaDescriptionField({}),
            PreviewField({
              hasGenerateFn: true,
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },

    // SIDEBAR
    featuredField({ index: true }),
    ...slugField(),
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        // Set on publishing. Nothing to fill in on a draft.
        condition: (data) => Boolean(data?.publishedAt),
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (siblingData._status === 'published' && !value) {
              return new Date()
            }
            return value
          },
        ],
      },
    },
  ],
  hooks: {
    afterChange: [revalidateProject],
    afterDelete: [
      ({ doc, req: { context } }) => {
        if (context.disableRevalidate) return doc
        expireTag(CACHE_TAGS.projects)
        if (doc?.slug) expireTag(CACHE_TAGS.project(doc.slug))
        return doc
      },
    ],
  },
  versions: {
    // Drafts without autosave: autosave wrote an empty draft the moment "Create" was
    // opened. Live preview (server-side RefreshRouteOnSave) still works, but now
    // refreshes on "Save draft" rather than every 2s.
    drafts: true,
    maxPerDoc: 50,
  },
  authorship: false,
})
