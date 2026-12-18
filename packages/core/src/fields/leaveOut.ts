import type { CheckboxField } from 'payload'

/** "There isn't one": takes a record off the To do list. Only for people who are signed in. */
export const leaveOutField = (
  name: string,
  label: string,
  missing: (data: any) => boolean,
  position?: 'sidebar',
): CheckboxField => ({
  name,
  label,
  type: 'checkbox',
  access: { read: ({ req }) => Boolean(req.user) },
  admin: {
    condition: (data, _siblingData, { operation }) => operation === 'update' && missing(data),
    description: 'Keeps it off the To do list.',
    position,
  },
})
