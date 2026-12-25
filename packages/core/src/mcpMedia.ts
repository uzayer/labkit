import { defineCollectionTool } from '@payloadcms/plugin-mcp'
import type { CollectionSlug, GlobalSlug, PayloadRequest } from 'payload'

/** Collections that never hold a Media link of their own (or hold sensitive auth/form/role data). */
const NOT_CONTENT = [
  'search',
  'import-runs',
  'review-items',
  'users',
  'roles',
  'team-roles',
  'forms',
  'form-submissions',
  'redirects',
]

type MediaFile = { id: number | string; filename?: string | null }

/**
 * Checks whether a parsed record tree references any Media ID (exact scalar match)
 * or filename (exact match or URL/path segment boundary, avoiding `a.png` matching `ba.png`).
 */
function collectMediaHits(
  record: unknown,
  idSet: Set<string>,
  filenameList: Array<{ id: string; re: RegExp; filename: string }>,
  recordID: unknown,
  hits: Set<string>,
): void {
  const stack: unknown[] = [record]
  const ownId = recordID !== undefined ? String(recordID) : undefined
  while (stack.length > 0) {
    const value = stack.pop()
    if (typeof value === 'string') {
      if (value !== ownId && idSet.has(value)) hits.add(value)
      if (filenameList.length > 0) {
        for (const entry of filenameList) {
          if (entry.id === ownId || hits.has(entry.id)) continue
          if (value === entry.filename || entry.re.test(value)) hits.add(entry.id)
        }
      }
    } else if (typeof value === 'number') {
      const asString = String(value)
      if (asString !== ownId && idSet.has(asString)) hits.add(asString)
    } else if (Array.isArray(value)) {
      for (const item of value) stack.push(item)
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) stack.push(item)
    }
  }
}

/**
 * Where each Media file is still used, by Media ID. The database blanks a link to a deleted
 * file without an error, so nothing else would warn that a record lost its photo.
 *
 * Walks each record's values, which also covers rich text, page blocks and drafts.
 * Labs have hundreds of records, so reading them all is fine.
 */
export const findMediaUses = async (
  req: PayloadRequest,
  files: MediaFile[],
): Promise<Map<string, string[]>> => {
  const { payload } = req
  const uses = new Map<string, Set<string>>()
  const idSet = new Set(files.map((file) => String(file.id)))
  const filenameList = files.flatMap(({ id, filename }) => {
    if (!filename) return []
    const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return [
      {
        id: String(id),
        filename,
        re: new RegExp(`(?:^|[/\\\\\\s"'?&=])${escaped}(?:$|[\\s"'?#&])`),
      },
    ]
  })
  const note = (label: string, record: unknown, recordID?: unknown) => {
    const hits = new Set<string>()
    collectMediaHits(record, idSet, filenameList, recordID, hits)
    for (const id of hits) {
      uses.set(id, (uses.get(id) ?? new Set()).add(label))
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
