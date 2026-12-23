import type { PayloadRequest, SanitizedPermissions } from 'payload'

import { withoutLink } from '../collections/Publications/withoutLink'
import { readFeaturesForRequest } from '../globals/Features/features'
import type { Media } from '../types'
import {
  type AttentionItem,
  endedGrants,
  getAttentionItems,
  monthsSince,
  publishedSince,
} from './attention'

export interface EndedGrant {
  id: string
  title: string
  funder: string
  endDate: string
  precision?: string | null
  href: string
}
export interface Announceable {
  id: string
  title: string
  meta: string
  date: string
  /** How long ago it came out. */
  months: number
}
export interface Detail {
  id: string
  /** A paper's title or a person's name. */
  label: string
  ok: boolean
  /** Missing for good, so nobody is asked for it again. */
  excused: boolean
  href: string
  year?: number
  photo?: string
}
export interface ToDoData {
  /** What has no section below, as links. */
  other: AttentionItem[]
  grants: EndedGrant[]
  news: null | {
    createHref: string
    last: { date: string; href: string; months: number; photo?: string; title: string }
    papers: Announceable[]
  }
  papers: Detail[]
  people: Detail[]
}

const photoUrl = (photo: unknown) => {
  const media = photo && typeof photo === 'object' ? (photo as Media) : null
  return media?.variants?.avatar?.url || media?.url || undefined
}

/** Everything the To do page needs, for what this person may edit. */
export async function getToDo(
  req: PayloadRequest,
  permissions?: SanitizedPermissions,
): Promise<ToDoData> {
  const { payload } = req
  const features = await readFeaturesForRequest(req)
  const may = permissions?.collections
  const list = (slug: string) => `${payload.config.routes.admin}/collections/${slug}`
  const all = { depth: 0, overrideAccess: false, pagination: false, req } as const

  const [attention, grants, latest, papers, unlinked, people] = await Promise.all([
    getAttentionItems(req, permissions),
    features.grants && may?.grants?.update
      ? payload.find({
          ...all,
          collection: 'grants',
          select: { datePrecision: true, endDate: true, funderLabel: true, title: true },
          sort: 'endDate',
          where: { and: endedGrants() },
        })
      : null,
    features.newsItems && may?.news?.create
      ? payload.find({
          ...all,
          collection: 'news',
          depth: 1,
          limit: 1,
          pagination: true,
          select: { date: true, photo: true, title: true },
          sort: '-date',
        })
      : null,
    may?.publications?.update
      ? payload.find({
          ...all,
          collection: 'publications',
          select: { noLink: true, title: true, year: true },
          sort: ['year', 'title'],
          where: { displayInWebsite: { not_equals: false } },
        })
      : null,
    may?.publications?.update
      ? payload.find({
          ...all,
          collection: 'publications',
          select: { year: true },
          where: { and: withoutLink },
        })
      : null,
    may?.team?.update
      ? payload.find({
          ...all,
          collection: 'team',
          depth: 1,
          select: { name: true, noPhoto: true, photo: true },
          sort: 'name',
          where: { displayInWebsite: { equals: true } },
        })
      : null,
  ])

  const last = latest?.docs[0]
  const unannounced = last
    ? await payload.find({
        ...all,
        collection: 'publications',
        select: { publicationDate: true, title: true, venueLabel: true, year: true },
        sort: '-publicationDate',
        where: { and: publishedSince(last.date) },
      })
    : null
  const gaps = new Set(unlinked?.docs.map((paper) => paper.id))

  return {
    other: attention.filter((item) => !item.onPage),
    grants: (grants?.docs ?? []).map((grant) => ({
      id: grant.id,
      title: grant.title,
      funder: grant.funderLabel ?? '',
      endDate: grant.endDate!,
      precision: grant.datePrecision,
      href: `${list('grants')}/${grant.id}`,
    })),
    news:
      last && unannounced?.docs.length
        ? {
            createHref: `${list('news')}/create`,
            last: {
              date: last.date,
              href: `${list('news')}/${last.id}`,
              months: monthsSince(last.date),
              photo: photoUrl(last.photo),
              title: last.title,
            },
            papers: unannounced.docs.map((paper) => ({
              id: paper.id,
              title: paper.title,
              meta: [paper.venueLabel, paper.year].filter(Boolean).join(', '),
              date: paper.publicationDate!,
              months: monthsSince(paper.publicationDate!),
            })),
          }
        : null,
    papers: (papers?.docs ?? []).map((paper) => ({
      id: paper.id,
      label: paper.title,
      ok: !gaps.has(paper.id),
      excused: gaps.has(paper.id) && Boolean(paper.noLink),
      href: `${list('publications')}/${paper.id}`,
      year: paper.year,
    })),
    people: (people?.docs ?? []).map((person) => ({
      id: person.id,
      label: person.name ?? '',
      ok: Boolean(person.photo),
      excused: !person.photo && Boolean(person.noPhoto),
      href: `${list('team')}/${person.id}`,
      photo: photoUrl(person.photo),
    })),
  }
}
