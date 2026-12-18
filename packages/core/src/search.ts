import { addDataAndFileToRequest, type CollectionSlug, type Endpoint } from 'payload'

import { TEAM_ROLE_LABELS } from './collections/Team/roles'
import { formatPreciseDate } from './utilities/preciseDate'

export interface FoundRecord {
  collection: CollectionSlug
  id: string
  title: string
  /** One thing that tells it from a record with the same title. */
  detail?: string
}

type Doc = { id: string } & Record<string, string | undefined>

interface Searchable {
  title: 'name' | 'title'
  /** The fields `detail` reads, and the only ones fetched besides the title. */
  fields: string[]
  detail: (doc: Doc) => string | undefined
  sort: string
}

const PER_COLLECTION = 5

/** The records ⌘K finds, in the order their collections are listed. */
const SEARCHABLE: Partial<Record<CollectionSlug, Searchable>> = {
  publications: {
    title: 'title',
    fields: ['year', 'status'],
    // A preprint shares its title with the published paper.
    detail: ({ status, year }) =>
      [year, status === 'preprint' && 'preprint'].filter(Boolean).join(', '),
    sort: '-year',
  },
  team: {
    title: 'name',
    fields: ['role', 'displayInWebsite'],
    detail: ({ displayInWebsite, role }) =>
      displayInWebsite ? TEAM_ROLE_LABELS[role ?? ''] : 'not on the website',
    // Lab members before the co-authors imports bring in.
    sort: '-displayInWebsite',
  },
  news: {
    title: 'title',
    fields: ['date', 'datePrecision'],
    detail: ({ date, datePrecision }) => date && formatPreciseDate(date, datePrecision),
    sort: '-date',
  },
  projects: {
    title: 'title',
    fields: ['status', '_status'],
    detail: ({ _status, status }) => (_status === 'draft' ? 'draft' : status),
    sort: 'title',
  },
  awards: { title: 'title', fields: ['year'], detail: ({ year }) => year, sort: '-year' },
  grants: {
    title: 'title',
    fields: ['startDate', 'status'],
    detail: ({ startDate, status }) => startDate?.slice(0, 4) ?? status,
    sort: '-startDate',
  },
  'research-themes': {
    title: 'title',
    fields: ['shortDescription'],
    detail: ({ shortDescription }) => shortDescription,
    sort: 'title',
  },
  venues: {
    title: 'name',
    fields: ['shortName', 'type'],
    detail: ({ shortName, type }) => shortName || type,
    sort: 'name',
  },
  organizations: {
    title: 'name',
    fields: ['shortName', 'country'],
    detail: ({ country, shortName }) => shortName || country,
    sort: 'name',
  },
}

/** Backs ⌘K (admin/Search.tsx): the records whose title or name has the typed words. */
export const searchEndpoint: Endpoint = {
  path: '/labkit/search',
  method: 'post',
  handler: async (req) => {
    const { payload, user } = req
    if (!user) return Response.json({ error: 'Log in to search.' }, { status: 401 })
    await addDataAndFileToRequest(req)
    const text = String(req.data?.text ?? '')
      .trim()
      .slice(0, 200)
    if (!text) return Response.json({ records: [] })

    const groups = await Promise.all(
      (Object.entries(SEARCHABLE) as [CollectionSlug, Searchable][]).map(
        async ([collection, { detail, fields, sort, title }]): Promise<FoundRecord[]> => {
          // The sidebar's own rule, which also covers a Feature the Lab has switched off.
          const { hidden } = payload.collections[collection].config.admin
          if (typeof hidden === 'function' ? hidden({ user }) : hidden) return []

          const { docs } = await payload.find({
            collection,
            depth: 0,
            // Finds nothing, rather than failing the whole search, where the user may not read.
            disableErrors: true,
            limit: PER_COLLECTION,
            overrideAccess: false,
            pagination: false,
            req,
            select: Object.fromEntries([title, ...fields].map((field) => [field, true])),
            sort,
            where: { [title]: { like: text } },
          })
          return (docs as unknown as Doc[]).map((doc) => ({
            collection,
            id: doc.id,
            title: doc[title] || 'Untitled',
            detail: detail(doc) || undefined,
          }))
        },
      ),
    )
    return Response.json({ records: groups.flat() })
  },
}
