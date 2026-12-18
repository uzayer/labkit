import { Award, ExternalLink, FileText, FolderKanban, Newspaper, Plus, Users } from 'lucide-react'
import type { CollectionSlug, WidgetServerProps, Where } from 'payload'
import React from 'react'

import { readFeaturesForRequest } from '../globals/Features/features'
import { serverUrl } from '../utilities/serverUrl'
import { listHref } from './attention'
import './index.scss'

const month = (date: string) =>
  new Date(date).toLocaleDateString('en', { month: 'short', timeZone: 'UTC', year: 'numeric' })

const onSite: Where = { displayInWebsite: { not_equals: false } }
const shownPeople: Where = { displayInWebsite: { equals: true } }

/** What visitors see: how much of each thing there is, how recent it is, and a way to add one. */
export async function SiteOverview({ permissions, req }: WidgetServerProps) {
  const { payload } = req
  const adminRoute = payload.config.routes.admin
  const features = await readFeaturesForRequest(req)

  const read = { depth: 0, limit: 1, overrideAccess: false, req } as const
  const count = async (collection: CollectionSlug, where?: Where) =>
    (await payload.count({ collection, overrideAccess: false, req, where })).totalDocs

  const [news, publications, people, alumni, projects, ongoing, awards] = await Promise.all([
    features.newsItems ? payload.find({ ...read, collection: 'news', sort: '-date' }) : null,
    payload.find({
      ...read,
      collection: 'publications',
      sort: ['-year', '-publicationDate'],
      where: onSite,
    }),
    count('team', shownPeople),
    count('team', { and: [shownPeople, { role: { equals: 'alumni' } }] }),
    features.projects ? count('projects') : null,
    features.projects ? count('projects', { status: { equals: 'ongoing' } }) : null,
    features.awards ? payload.find({ ...read, collection: 'awards', sort: '-year' }) : null,
  ])

  const latestNews = news?.docs[0]
  const latestPaper = publications.docs[0]
  const latestAward = awards?.docs[0]

  const cards = [
    news && {
      slug: 'news',
      Icon: Newspaper,
      label: 'News',
      total: news.totalDocs,
      detail:
        latestNews &&
        `Latest: ${latestNews.datePrecision === 'year' ? latestNews.date.slice(0, 4) : month(latestNews.date)}`,
    },
    {
      slug: 'publications',
      Icon: FileText,
      label: 'Publications',
      total: publications.totalDocs,
      detail:
        latestPaper &&
        `Latest: ${latestPaper.publicationDate ? month(latestPaper.publicationDate) : latestPaper.year}`,
    },
    {
      slug: 'team',
      Icon: Users,
      label: 'People',
      total: people,
      detail: people > 0 && `${people - alumni} current, ${alumni} alumni`,
      conditions: [shownPeople],
    },
    projects !== null && {
      slug: 'projects',
      Icon: FolderKanban,
      label: 'Projects',
      total: projects,
      detail: projects > 0 && `${ongoing} ongoing`,
    },
    awards && {
      slug: 'awards',
      Icon: Award,
      label: 'Awards',
      total: awards.totalDocs,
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
        {cards.map(({ Icon, conditions, detail, label, slug, total }) => (
          <li key={slug}>
            <a href={listHref(adminRoute, slug, conditions)}>
              <span className="labkit-widget__label">
                <Icon aria-hidden size={16} />
                {label}
              </span>
              <strong>{total}</strong>
              <small>{detail || 'None yet'}</small>
            </a>
            {permissions?.collections?.[slug]?.create && (
              <a
                aria-label={`Add to ${label}`}
                className="labkit-widget__add"
                href={`${adminRoute}/collections/${slug}/create`}
              >
                <Plus aria-hidden size={14} />
                Add
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
