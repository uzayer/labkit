import { getTranslation } from '@payloadcms/translations'
import type { CollectionSlug, WidgetServerProps } from 'payload'
import React from 'react'

import {
  FEATURE_COLLECTIONS,
  type FeatureName,
  readFeaturesForRequest,
} from '../globals/Features/features'
import './index.scss'

const SHOWN = 5

const UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
] as const

function ago(date: string): string {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return format.format(-Math.floor(seconds / size), unit)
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
        const { docs } = await payload.find({
          collection: slug,
          depth: 0,
          limit: SHOWN,
          overrideAccess: false,
          req,
          sort: '-updatedAt',
          // Imported co-authors aren't on the site.
          where: slug === 'team' ? { displayInWebsite: { equals: true } } : undefined,
        })
        const { labels } = payload.collections[slug].config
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
            title: (slug === 'team' ? name : title) || 'Untitled',
            updatedAt,
          }
        })
      }),
    )
  )
    .flat()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, SHOWN)

  return (
    <section className="card labkit-widget">
      <h2>Recent changes</h2>
      {changes.length === 0 ? (
        <p>Nothing yet.</p>
      ) : (
        <ul className="labkit-widget__rows">
          {changes.map(({ id, added, href, kind, title, updatedAt }) => (
            <li key={id}>
              <a href={href}>
                <span>{title}</span>
                <small>
                  {kind} {added ? 'added' : 'edited'} {ago(updatedAt)}
                </small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
