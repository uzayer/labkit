import { getTranslation } from '@payloadcms/translations'
import type { CollectionSlug, Where, WidgetServerProps } from 'payload'
import React from 'react'

import {
  FEATURE_COLLECTIONS,
  type FeatureName,
  readFeaturesForRequest,
} from '../globals/Features/features'
import { listHref } from './attention'
import './index.scss'

const SHOWN = 5
/** Read from each collection, so a run of edits can be counted. */
const READ = 25
/** This many of one kind in a row, each within an hour of the last, were one piece of work. */
const RUN = 3
const HOUR = 3_600_000

const UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
] as const

const RELATIVE_TIME_FORMAT = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function ago(date: string): string {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return RELATIVE_TIME_FORMAT.format(-Math.floor(seconds / size), unit)
  }
  return 'just now'
}

/**
 * The newest edits across the site's content, whoever or whatever made them: editors often
 * share an account, and Claude edits through MCP, so "recently viewed" would miss most.
 */
export async function RecentChanges({ req }: WidgetServerProps) {
  const { i18n, payload } = req
  const features = await readFeaturesForRequest(req)
  const slugs: CollectionSlug[] = [
    'publications',
    'team',
    ...(Object.keys(FEATURE_COLLECTIONS) as FeatureName[])
      .filter((name) => features[name])
      .map((name) => FEATURE_COLLECTIONS[name]),
  ]

  const changes = (
    await Promise.all(
      slugs.map(async (slug) => {
        // Imported co-authors aren't on the site.
        const conditions: Where[] = slug === 'team' ? [{ displayInWebsite: { equals: true } }] : []
        const { docs, hasNextPage } = await payload.find({
          collection: slug,
          depth: 0,
          limit: READ,
          overrideAccess: false,
          req,
          select:
            slug === 'team'
              ? { createdAt: true, name: true, updatedAt: true }
              : { createdAt: true, title: true, updatedAt: true },
          sort: '-updatedAt',
          where: { and: conditions },
        })
        const { labels } = payload.collections[slug].config
        const all = listHref(payload.config.routes.admin, slug, conditions)
        return docs.map((doc) => {
          const { id, createdAt, name, title, updatedAt } = doc as {
            id: string
            createdAt: string
            name?: string | null
            title?: string | null
            updatedAt: string
          }
          return {
            id,
            added: Math.abs(Date.parse(updatedAt) - Date.parse(createdAt)) < 2000,
            href: `${payload.config.routes.admin}/collections/${slug}/${id}`,
            kind: getTranslation(labels.singular, i18n),
            kinds: getTranslation(labels.plural, i18n),
            listHref: `${all}${all.includes('?') ? '&' : '?'}sort=-updatedAt`,
            more: hasNextPage,
            slug,
            title: (slug === 'team' ? name : title) || 'Untitled',
            updatedAt,
          }
        })
      }),
    )
  )
    .flat()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  type Change = (typeof changes)[number]
  const runs: Change[][] = []
  for (const change of changes) {
    const run = runs.at(-1)
    const last = run?.at(-1)
    if (
      last?.slug === change.slug &&
      last.added === change.added &&
      Date.parse(last.updatedAt) - Date.parse(change.updatedAt) < HOUR
    ) {
      run!.push(change)
    } else runs.push([change])
  }
  const rows = runs
    .flatMap((run) => (run.length < RUN ? run.map((change) => [change]) : [run]))
    .slice(0, SHOWN)

  return (
    <section className="card labkit-widget">
      <h2>Recent changes</h2>
      {rows.length === 0 ? (
        <p>Nothing yet.</p>
      ) : (
        <ul className="labkit-widget__rows">
          {rows.map((row) => {
            const [{ id, added, href, kind, kinds, listHref: all, more, title, updatedAt }] =
              row as [Change]
            const did = added ? 'added' : 'edited'
            const one = row.length === 1
            return (
              <li key={id}>
                <a href={one ? href : all}>
                  <span>
                    {one
                      ? title
                      : // Where the last one read is in it, there may be more.
                        `${row.length}${more && row.length === READ ? '+' : ''} ${kinds} ${did}`}
                  </span>
                  <small>
                    {one && `${kind} ${did} `}
                    {ago(updatedAt)}
                  </small>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
