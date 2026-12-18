import type { TextField, UIField } from 'payload'

/** The question at the top of a new record (admin/QuickStart.tsx). Gone once it is saved. */
export const quickStartField = (component: string, name = 'quickStart'): UIField => ({
  name,
  type: 'ui',
  admin: {
    components: { Field: `@labkit/core/client#${component}` },
    condition: (_data, _siblingData, { operation }) => operation === 'create',
  },
})

/** What that question was answered with, for a hook to act on once the record is saved. Not stored. */
export const quickStartAnswer = (name: string): TextField => ({
  name,
  type: 'text',
  virtual: true,
  admin: { hidden: true },
})
