import type { CollectionAfterReadHook } from 'payload'

// The `user` collection has access control locked so that users are not publicly accessible
// This means that we need to populate the authors manually here to protect user privacy
// GraphQL will not return mutated user data that differs from the underlying schema
// So we use an alternative `populatedAuthors` field to populate the user data, hidden from the admin UI
export const populateAuthors: CollectionAfterReadHook = async ({ doc, req, req: { payload } }) => {
  if (Array.isArray(doc?.authors) && doc.authors.length > 0) {
    const ids = [
      ...new Set<string>(
        (doc.authors as unknown[])
          .map((author) =>
            author && typeof author === 'object' ? (author as { id?: unknown }).id : author,
          )
          .filter((id): id is string => typeof id === 'string' && id.length > 0),
      ),
    ]

    if (ids.length === 0) return doc

    const { docs: authorDocs } = await payload.find({
      collection: 'users',
      where: { id: { in: ids } },
      depth: 0,
      limit: ids.length,
      pagination: false,
      req,
      overrideAccess: true,
      select: { name: true },
    })

    const byId = new Map(authorDocs.map((authorDoc) => [authorDoc.id, authorDoc]))
    doc.populatedAuthors = ids
      .map((id) => byId.get(id))
      .filter((authorDoc): authorDoc is NonNullable<typeof authorDoc> => Boolean(authorDoc))
      .map((authorDoc) => ({
        id: authorDoc.id,
        name: authorDoc.name,
      }))
  }

  return doc
}
