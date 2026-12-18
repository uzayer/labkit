import type { ArrayField, CollapsibleField, Field, RowField, TextField, UIField } from 'payload'

/**
 * How a form asks for things (admin/form). These only change what is drawn: the schema, the
 * API and imports see the same fields.
 */
const client = (name: string) => `@labkit/core/client#${name}`

/** A select laid out as buttons. For up to about a dozen options. */
export const asChoices = { Field: client('ChoiceField') }

/** A `hasMany` relationship to a short list, laid out as buttons. */
export const asToggles = { Field: client('ToggleRecordsField') }

/** A `hasMany` relationship to people, as faces and names. */
export const asFaces = { Field: client('PickPeopleField') }

/** A relationship and the text field beside it, as one box. Give that text field `drawnElsewhere`. */
export const asNameOrRecord = (clientProps: {
  nameField: string
  placeholder?: string
  plural: string
}) => ({ Field: { path: client('NameOrRecordField'), clientProps } })

/** For a field that another one draws. */
export const drawnElsewhere = { Field: client('NoField') }

/** An image to click or drop a file on. */
export const asPhoto = (shape: 'face' | 'logo' | 'wide', describesItself = false) => ({
  Field: { path: client('PhotoField'), clientProps: { describesItself, shape } },
})

/** A group of `type`, `link` and `upload` as one box that takes either. */
export const asPdf = { Field: client('PdfField') }

/** An array of `personRow`s as one line each. */
export const asPeople = (clientProps: {
  custom: string
  more: string
  placeholder?: string
  roles?: [string, string][]
}): NonNullable<NonNullable<ArrayField['admin']>['components']> => ({
  Field: { path: client('PeopleField'), clientProps },
})

/** The first text field, set as the heading of what is being written. */
export const titleInput: TextField['admin'] = { className: 'labkit-title-input' }

/** The same for a title, which can be long enough to need several lines. */
export const asTitle = { ...titleInput, components: { Field: client('TitleField') } }

/** An image at the left, with the fields that name the record beside it. */
export const head = (photo: Field, beside: Field[]): RowField => ({
  type: 'row',
  admin: { className: 'labkit-head' },
  fields: [photo, ...beside],
})

/** What most records leave empty. The label says what is inside, so nobody opens it to look. */
export const fold = (label: string, fields: Field[], description?: string): CollapsibleField => ({
  type: 'collapsible',
  label,
  admin: { description, initCollapsed: true },
  fields,
})

/** A line under a field, like a suggestion. Draws nothing until it has something to say. */
export const tip = (name: string, component: string): UIField => ({
  name,
  type: 'ui',
  admin: { components: { Field: client(component) } },
})
