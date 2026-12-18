import { defineCollectionTool } from '@payloadcms/plugin-mcp'
import type { CollectionSlug, GlobalSlug, PayloadRequest } from 'payload'

/** The search index and the import queue: they never hold a Media link of their own. */
const NOT_CONTENT = ['search', 'import-runs', 'review-items']

type MediaFile = { id: number | string; filename?: string | null }

/**
 * Where each Media file is still used, by Media ID. The database blanks a link to a deleted
 * file without an error, so nothing else would warn that a record lost its photo.
 *
 * It looks for the file's ID or name anywhere in each record, which also covers rich text,
 * page blocks and drafts. Labs have hundreds of records, so reading them all is fine.
 */
export const findMediaUses = async (
  req: PayloadRequest,
  files: MediaFile[],
): Promise<Map<string, string[]>> => {
  const { payload } = req
  const uses = new Map<string, Set<string>>()
  const note = (label: string, record: unknown, recordID?: unknown) => {
    const text = JSON.stringify(record)
    for (const { id, filename } of files) {
      if (id === recordID) continue
      if (!text.includes(JSON.stringify(id)) && !(filename && text.includes(filename))) continue
      uses.set(String(id), (uses.get(String(id)) ?? new Set()).add(label))
    }
  }
  // Every record counts, including ones this user can't open.
  const everything = { depth: 0, locale: 'all', overrideAccess: true, req } as const

  for (const { slug, versions } of payload.config.collections) {
    if (slug.startsWith('payload-') || NOT_CONTENT.includes(slug)) continue
    for (const draft of versions?.drafts ? [false, true] : [false]) {
      const { docs } = await payload.find({
        ...everything,
        collection: slug as CollectionSlug,
        draft,
        pagination: false,
      })
      for (const doc of docs) note(`${slug} ${doc.id}`, doc, slug === 'media' ? doc.id : undefined)
    }
  }
  for (const { slug, versions } of payload.config.globals) {
    for (const draft of versions?.drafts ? [false, true] : [false]) {
      note(slug, await payload.findGlobal({ ...everything, slug: slug as GlobalSlug, draft }))
    }
  }
  return new Map([...uses].map(([id, labels]) => [id, [...labels]]))
}

export const findUnusedMediaTool = defineCollectionTool({
  annotations: { readOnlyHint: true, title: 'Find Unused Media' },
  description:
    'List the Media files no record uses. Show the user this list and get their OK before deleting any: a deleted file cannot be restored.',
}).handler(async ({ req }) => {
  const { docs } = await req.payload.find({
    collection: 'media',
    depth: 0,
    overrideAccess: false,
    pagination: false,
    req,
    select: { alt: true, createdAt: true, filename: true, filesize: true },
  })
  const uses = await findMediaUses(req, docs)
  const unused = docs.filter(({ id }) => !uses.has(String(id)))
  return {
    content: [
      { type: 'text', text: `${unused.length} of ${docs.length} files are unused.` },
      { type: 'text', text: JSON.stringify(unused) },
    ],
  }
})
