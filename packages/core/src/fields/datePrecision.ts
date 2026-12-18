import type { DateField, SelectField } from 'payload'

/** How much of a record's dates is known. The site never prints a day or month nobody gave. */
export const datePrecisionField = (
  defaultValue: 'day' | 'year',
  overrides: { required?: true; width: string },
): SelectField =>
  ({
    name: 'datePrecision',
    label: 'How exact is it?',
    type: 'select',
    defaultValue,
    ...(overrides.required && { required: true }),
    options: [
      { label: 'Exact day', value: 'day' },
      { label: 'Month only', value: 'month' },
      { label: 'Year only', value: 'year' },
    ],
    admin: { width: overrides.width },
  }) as SelectField

export const preciseDateAdmin = (width: string): DateField['admin'] => ({
  width,
  date: { pickerAppearance: 'dayOnly' },
  components: {
    Cell: '@labkit/core/client#PreciseDateCell',
    Field: '@labkit/core/client#PreciseDateField',
  },
})
