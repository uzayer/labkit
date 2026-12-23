import type { GlobalConfig } from 'payload'

import { hasPermission } from '../../utilities/checkPermission'
import { HISTORY_LIMIT } from '../../collections/history'
import { webAddress } from '../../fields/validate'
import { revalidateLabInfo } from './hooks/revalidateLabInfo'

/**
 * LabInfo - Global configuration for the research lab
 * Maps to schema.org: ResearchOrganization
 * This provides the root organization context for all JSON-LD output
 */
export const LabInfo: GlobalConfig = {
  slug: 'lab-info',
  label: 'Lab Info',
  admin: {
    group: 'Lab',
    description: "The site's own words, and the lab's details.",
  },
  access: {
    read: () => true,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  fields: [
    {
      // Unnamed tabs: the fields keep their paths, whichever tab they sit on.
      type: 'tabs',
      tabs: [
        {
          label: 'Home page',
          fields: [
            {
              name: 'headline',
              type: 'text',
              admin: { description: 'One line on what the lab does. The home page opens with it.' },
            },
            {
              name: 'intro',
              type: 'textarea',
              admin: { description: 'The short paragraph under it.' },
            },
            // Curated Organization lists. Ordered relationships rather than per-record
            // flags, because the order is editorial (the home logo strip reads left
            // to right) and a checkbox on Organization cannot express it.
            {
              name: 'homePartners',
              label: 'Partner logos',
              type: 'relationship',
              relationTo: 'organizations',
              hasMany: true,
              admin: { description: 'Shown in this order. Give each organization a logo.' },
            },
          ],
        },
        {
          label: 'About',
          fields: [
            {
              name: 'about',
              label: 'About page',
              type: 'richText',
              admin: {
                description:
                  'What the lab does, how it works, and its history. Each Heading 2 starts a new section of the page.',
              },
            },
            {
              name: 'collaborators',
              label: 'Collaborating institutions',
              type: 'relationship',
              relationTo: 'organizations',
              hasMany: true,
              admin: { description: 'Listed in this order.' },
            },
          ],
        },
        {
          label: 'Join us',
          fields: [
            {
              name: 'recruitment',
              label: 'Next intake',
              type: 'group',
              admin: {
                description: 'Leave both empty when no dates are announced.',
                hideGutter: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'opens',
                      type: 'date',
                      admin: {
                        width: '50%',
                        date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
                      },
                    },
                    {
                      name: 'closes',
                      type: 'date',
                      admin: {
                        width: '50%',
                        date: { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' },
                      },
                      validate: (value, { siblingData }) => {
                        const opens = (siblingData as { opens?: string | null })?.opens
                        if (value && opens && new Date(value) < new Date(opens)) {
                          return 'Closing date must be on or after the opening date.'
                        }
                        return true
                      },
                    },
                  ],
                },
              ],
            },
            {
              name: 'joinUs',
              label: 'Join us page',
              type: 'richText',
              admin: {
                description:
                  'Who can join and how to apply. The apply button writes to the email under Contact.',
              },
            },
          ],
        },
        {
          label: 'Contact',
          fields: [
            { name: 'email', type: 'email' },
            {
              name: 'location',
              type: 'group',
              label: false,
              admin: { hideGutter: true },
              fields: [
                { name: 'address', label: 'Street address', type: 'text' },
                {
                  type: 'row',
                  fields: [
                    { name: 'city', type: 'text', admin: { width: '50%' } },
                    { name: 'country', type: 'text', admin: { width: '50%' } },
                  ],
                },
              ],
            },
            {
              name: 'socials',
              label: 'Social profiles',
              type: 'array',
              labels: { singular: 'Profile', plural: 'Profiles' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'platform',
                      type: 'select',
                      required: true,
                      options: [
                        { label: 'X (Twitter)', value: 'x' },
                        { label: 'GitHub', value: 'github' },
                        { label: 'LinkedIn', value: 'linkedin' },
                        { label: 'Facebook', value: 'facebook' },
                        { label: 'Google Scholar', value: 'google-scholar' },
                        { label: 'YouTube', value: 'youtube' },
                        { label: 'ResearchGate', value: 'researchgate' },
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
          label: 'Name & search',
          description: 'What the lab is called, and what search engines are told about it.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'name', type: 'text', required: true, admin: { width: '70%' } },
                { name: 'shortName', type: 'text', admin: { width: '30%' } },
              ],
            },
            {
              name: 'description',
              type: 'textarea',
              admin: { description: 'One or two sentences, for search results and link previews.' },
            },
            { name: 'logo', type: 'upload', relationTo: 'media' },
            {
              type: 'row',
              fields: [
                {
                  name: 'url',
                  label: 'Website address',
                  type: 'text',
                  validate: webAddress(),
                  admin: { placeholder: 'https://', width: '70%' },
                },
                {
                  name: 'foundingDate',
                  label: 'Founded',
                  type: 'date',
                  admin: {
                    width: '30%',
                    date: {
                      displayFormat: 'yyyy',
                      overrides: { showMonthYearPicker: false, showYearPicker: true },
                      pickerAppearance: 'monthOnly',
                    },
                  },
                },
              ],
            },
            {
              name: 'parentOrganization',
              label: 'University or institution',
              type: 'group',
              admin: { hideGutter: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', admin: { width: '50%' } },
                    {
                      name: 'department',
                      type: 'text',
                      admin: { placeholder: 'Department of ECE', width: '50%' },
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
              ],
            },
            {
              type: 'collapsible',
              label: 'IDs for search engines',
              admin: { initCollapsed: true },
              fields: [
                {
                  name: 'identifiers',
                  type: 'group',
                  label: false,
                  admin: { hideGutter: true },
                  fields: [
                    { name: 'ror_id', label: 'ROR ID', type: 'text' },
                    {
                      name: 'wikidata_id',
                      label: 'Wikidata ID',
                      type: 'text',
                      admin: { placeholder: 'Q123456' },
                    },
                    { name: 'openalex_id', label: 'OpenAlex ID', type: 'text' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'onboardingCompleted',
      type: 'checkbox',
      defaultValue: false,
      admin: { hidden: true },
    },
  ],
  hooks: {
    afterChange: [revalidateLabInfo],
  },
  versions: { drafts: false, max: HISTORY_LIMIT },
  authorship: false,
}
