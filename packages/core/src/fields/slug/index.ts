import type { CheckboxField, TextField } from 'payload'

import { formatSlugHook } from './formatSlug'

type Overrides = {
  slugOverrides?: Partial<TextField>
  checkboxOverrides?: Partial<CheckboxField>
  // Where the server builds a slug from when `fieldToUse` isn't in the data yet.
  // Field hooks run before collection hooks, so a value a collection hook derives
  // (Team's `name`) doesn't exist when this field's hook runs.
  fallback?: (data: Record<string, unknown>) => unknown
}

type Slug = (fieldToUse?: string, overrides?: Overrides) => [TextField, CheckboxField]

export const slugField: Slug = (fieldToUse = 'title', overrides = {}) => {
  const { slugOverrides, checkboxOverrides, fallback } = overrides

  // Only the server reads this now (formatSlugHook). The column stays, so no migration.
  const checkBoxField: CheckboxField = {
    name: 'slugLock',
    type: 'checkbox',
    defaultValue: true,
    admin: {
      hidden: true,
      position: 'sidebar',
    },
    ...checkboxOverrides,
  }

  // @ts-expect-error - ts mismatch Partial<TextField> with TextField
  const slugField: TextField = {
    name: 'slug',
    type: 'text',
    index: true,
    label: 'Web address',
    ...(slugOverrides || {}),
    hooks: {
      // Builds the slug for the admin form, the API and MCP alike
      beforeValidate: [formatSlugHook((data) => data[fieldToUse] || fallback?.(data))],
    },
    admin: {
      position: 'sidebar',
      ...(slugOverrides?.admin || {}),
      components: {
        Field: {
          path: '@labkit/core/client#SlugComponent',
          clientProps: {
            fieldToUse,
          },
        },
      },
    },
  }

  return [slugField, checkBoxField]
}
