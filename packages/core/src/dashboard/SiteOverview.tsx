import { Award, ExternalLink, FileText, FolderKanban, Newspaper, Plus, Users } from 'lucide-react'
import type { CollectionSlug, WidgetServerProps, Where } from 'payload'
import React from 'react'

import { readFeaturesForRequest } from '../globals/Features/features'
import type { Media } from '../types'
import { serverUrl } from '../utilities/serverUrl'
import { listHref } from './attention'
import './index.scss'

const month = (date: string) =>
  new Date(date).toLocaleDateString('en', { month: 'short', timeZone: 'UTC', year: 'numeric' })

const onSite: Where = { displayInWebsite: { not_equals: false } }
const shownPeople: Where = { displayInWebsite: { equals: true } }

const SHAPE_YEARS = 10
const FACES = 4

/** How many came out in each of the last ten years, oldest first. */
const byYear = (years: number[]) => {
  const first = new Date().getUTCFullYear() - SHAPE_YEARS + 1
  const counts = Array.from({ length: SHAPE_YEARS }, () => 0)
  for (const year of years) if (year - first in counts) counts[year - first]! += 1
  return counts
}

function Bars({ counts }: { counts: number[] }) {
  const most = Math.max(...counts, 1)
  return counts.map((count, i) => (
    // A year with nothing still shows a sliver, so the years line up between cards.
    // oxlint-disable-next-line react/no-array-index-key
    <i key={i} style={{ height: `${count ? Math.max((count / most) * 100, 12) : 4}%` }} />
  ))
}

/** What visitors see: how much of each thing there is, how recent it is, and a way to add one. */
export async function SiteOverview({ permissions, req }: WidgetServerProps) {
  const { payload } = req
  const adminRoute = payload.config.routes.admin
  const features = await readFeaturesForRequest(req)

  const read = { depth: 0, overrideAccess: false, pagination: false, req } as const
  const count = async (collection: CollectionSlug, where?: Where) =>
    (await payload.count({ collection, overrideAccess: false, req, where })).totalDocs

  const [news, publications, people, alumni, projects, ongoing, awards, faces] = await Promise.all([
    features.newsItems
      ? payload.find({
          ...read,
          collection: 'news',
          select: { date: true, datePrecision: true },
          sort: '-date',
        })
      : null,
    payload.find({
      ...read,
      collection: 'publications',
      select: { publicationDate: true, year: true },
      sort: ['-year', '-publicationDate'],
      where: onSite,
    }),
    count('team', shownPeople),
    count('team', { and: [shownPeople, { role: { equals: 'alumni' } }] }),
    features.projects ? count('projects') : null,
    features.projects ? count('projects', { status: { equals: 'ongoing' } }) : null,
    features.awards
      ? payload.find({ ...read, collection: 'awards', select: { year: true }, sort: '-year' })
      : null,
    payload.find({
      ...read,
      collection: 'team',
      depth: 1,
      limit: FACES,
      pagination: true,
      select: { photo: true },
      sort: 'name',
      where: {
        and: [shownPeople, { role: { not_equals: 'alumni' } }, { photo: { exists: true } }],
      },
    }),
  ])

  const latestNews = news?.docs[0]
  const latestPaper = publications.docs[0]
  const latestAward = awards?.docs[0]

  const photos = faces.docs.flatMap(({ photo }) => {
    const media = photo && typeof photo === 'object' ? (photo as Media) : null
    return media?.variants?.avatar?.url || media?.url || []
  })
  const current = people - alumni

  const cards = [
    news && {
      slug: 'news',
      add: 'Add news',
      shape: <Bars counts={byYear(news.docs.map((n) => new Date(n.date).getUTCFullYear()))} />,
      Icon: Newspaper,
      label: 'News',
      total: news.docs.length,
      detail:
        latestNews &&
        `Latest: ${latestNews.datePrecision === 'year' ? latestNews.date.slice(0, 4) : month(latestNews.date)}`,
    },
    {
      slug: 'publications',
      add: 'Add publication',
      shape: <Bars counts={byYear(publications.docs.map((p) => p.year))} />,
      Icon: FileText,
      label: 'Publications',
      total: publications.docs.length,
      detail:
        latestPaper &&
        `Latest: ${latestPaper.publicationDate ? month(latestPaper.publicationDate) : latestPaper.year}`,
    },
    {
      slug: 'team',
      add: 'Add person',
      shape: photos.length > 0 && (
        <>
          {photos.map((src) => (
            // oxlint-disable-next-line nextjs/no-img-element
            <img alt="" key={src} src={src} />
          ))}
          {current > photos.length && <span>+{current - photos.length}</span>}
        </>
      ),
      Icon: Users,
      label: 'People',
      total: people,
      detail: people > 0 && `${current} current, ${alumni} alumni`,
      conditions: [shownPeople],
    },
    projects !== null && {
      slug: 'projects',
      add: 'Add project',
      // One bar that fills up, because most projects have no date to count years by.
      shape: projects > 0 && (
        <>
          <b style={{ flexGrow: ongoing ?? 0 }} />
          <b data-rest style={{ flexGrow: projects - (ongoing ?? 0) }} />
        </>
      ),
      Icon: FolderKanban,
      label: 'Projects',
      total: projects,
      detail: projects > 0 && `${ongoing} ongoing`,
    },
    awards && {
      slug: 'awards',
      add: 'Add award',
      shape: <Bars counts={byYear(awards.docs.map((a) => a.year))} />,
      Icon: Award,
      label: 'Awards',
      total: awards.docs.length,
      detail: latestAward && `Latest: ${latestAward.year}`,
    },
  ].filter((card) => !!card)

  return (
    <section className="card labkit-widget">
      <header>
        <h2>On the site</h2>
        <a href={serverUrl} rel="noreferrer" target="_blank">
          View site
          <ExternalLink aria-hidden size={14} />
        </a>
      </header>
      <ul className="labkit-widget__cards">
        {cards.map(({ Icon, add, conditions, detail, label, shape, slug, total }) => (
          <li key={slug}>
            <a href={listHref(adminRoute, slug, conditions)}>
              <span className="labkit-widget__label">
                <Icon aria-hidden size={16} />
                {label}
              </span>
              <strong>{total}</strong>
              <span aria-hidden className="labkit-widget__shape">
                {total > 0 && shape}
              </span>
              <small>{detail || 'None yet'}</small>
            </a>
            {permissions?.collections?.[slug]?.create && (
              <a
                aria-label={add}
                className="labkit-widget__add"
                href={`${adminRoute}/collections/${slug}/create`}
              >
                <Plus aria-hidden size={16} />
                <span>Add</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
