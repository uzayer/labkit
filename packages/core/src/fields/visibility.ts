import type { CheckboxField } from 'payload'

/** The switch that decides whether a record appears on the site at all. */
export const displayInWebsiteField = (description?: string): CheckboxField => ({
  name: 'displayInWebsite',
  label: 'Show on the site',
  type: 'checkbox',
  defaultValue: true,
  index: true,
  admin: {
    components: { Cell: '@labkit/core/client#VisibilityCell' },
    description,
    position: 'sidebar',
  },
})

export const featuredField = (
  overrides: Partial<Pick<CheckboxField, 'index'>> = {},
): CheckboxField => ({
  name: 'featured',
  label: 'Feature on the home page',
  type: 'checkbox',
  defaultValue: false,
  ...overrides,
  admin: {
    components: { Cell: '@labkit/core/client#FeaturedCell' },
    position: 'sidebar',
  },
})
