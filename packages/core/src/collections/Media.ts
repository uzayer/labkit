import type { SharpCollectionConfig } from '@payloadcms/transformer-sharp'
import type { CollectionConfig } from 'payload'

import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'

import { anyone } from '../access/anyone'
import { fold } from '../fields/form'
import { hasPermission } from '../utilities/checkPermission'
import { sanitizeImageUpload } from './sanitizeImageUpload'

const webp = { format: 'webp', options: { quality: 80 } } as const

// Sharp settings live on the transformer (added in plugin.ts), not on the collection.
// Store the main file as WebP. Each variant needs its own formatOptions: the
// top-level setting only applies to the main file. Uploads arrive here already
// upright, stripped of metadata and at most 2560px (see sanitizeImageUpload).
// Payload cuts variants from the original, so they don't show an admin crop.
export const mediaSharpConfig: SharpCollectionConfig = {
  formatOptions: webp,
  variants: [
    {
      name: 'thumbnail',
      formatOptions: webp,
      width: 320,
      height: 320,
    },
    {
      name: 'avatar',
      formatOptions: webp,
      width: 400,
      height: 400,
      fit: 'cover',
      position: 'centre',
    },
    {
      name: 'card',
      formatOptions: webp,
      width: 800,
    },
    {
      name: 'og',
      formatOptions: webp,
      width: 1200,
      height: 630,
    },
  ],
}

/**
 * `staticDir` is where uploads go when no storage adapter (Blob) handles them.
 * The site passes it, anchored to its own source, because core's location
 * says nothing about where the site's `public/` is.
 */
export const createMedia = ({
  staticDir = path.resolve(process.cwd(), 'public/media'),
}: { staticDir?: string } = {}): CollectionConfig => ({
  slug: 'media',
  admin: {
    group: 'Library',
    description:
      'Images and PDFs. Large photos are made smaller for you. Other files must be under 4.5 MB. Location and camera data is removed from images.',
  },
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    update: hasPermission('canManageContent'),
  },
  fields: [
    {
      name: 'alt',
      label: 'What does it show?',
      type: 'text',
      required: false,
      admin: {
        description:
          'Read out to people who can’t see it. For a portrait, the person’s name is enough.',
        placeholder: 'Students testing a prototype at a table',
      },
    },
    fold('Caption', [
      {
        name: 'caption',
        label: false,
        type: 'richText',
        localized: true,
        editor: lexicalEditor({
          features: ({ rootFeatures }) => {
            return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
          },
        }),
      },
    ]),
  ],
  hooks: {
    beforeOperation: [sanitizeImageUpload],
  },
  upload: {
    // A file Payload fetches itself from a URL never passes sanitizeImageUpload.
    pasteURL: false,
    // Upload to the site's public/media directory, making them publicly accessible even outside of Payload
    staticDir,
    // Allow image uploads and PDF files. SVG is for partner logos: Payload rejects
    // SVGs with scripts or other active content on upload, and never resizes or
    // converts them, so an SVG keeps its vector original and gets no size variants.
    mimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'application/pdf',
    ],
    // Explicitly enable focal point selector
    focalPoint: true,
    adminThumbnail: 'thumbnail',
  },
  versions: false,
  authorship: false,
})
