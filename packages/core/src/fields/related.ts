import type { CollectionSlug, JoinField } from 'payload'

/** Records elsewhere that point at this one. Takes no room until there is something to show. */
export const relatedField = ({
  name,
  collection,
  columns,
  description,
  label,
  on,
}: {
  name: string
  collection: CollectionSlug
  columns: string[]
  description?: string
  label?: string
  on: string
}): JoinField => ({
  name,
  ...(label && { label }),
  type: 'join',
  collection,
  on,
  maxDepth: 0,
  admin: {
    position: 'sidebar',
    allowCreate: false,
    condition: (data) => Boolean(data?.[name]?.docs?.length),
    defaultColumns: columns,
    description,
  },
})
