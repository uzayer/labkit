import type { CollectionSlug, PayloadRequest, Where } from 'payload'

import { readFeaturesForRequest } from '../globals/Features/features'
import { readLabInfo } from '../onboarding/status'

export interface AttentionItem {
  key: string
  label: string
  href: string
}

/** A longer list stops being read. The rest move up as these are fixed. */
const MAX_ITEMS = 4
const STALE_NEWS_MONTHS = 6

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The admin list filtered by the same conditions an item was counted with. */
export const listHref = (adminRoute: string, slug: string, conditions: Where[] = []) => {
  const query = conditions.flatMap((condition, i) =>
    Object.entries(condition).flatMap(([field, operators]) =>
      Object.entries(operators).map(
        ([operator, value]) =>
          `where[and][${i}][${field}][${operator}]=${encodeURIComponent(String(value))}`,
      ),
    ),
  )
  return `${adminRoute}/collections/${slug}${query.length ? `?${query.join('&')}` : ''}`
}

/**
 * What the Lab should fix, most visible to a visitor first. Every item is derived from
 * data, so it drops off by itself once the work is done; nothing is stored.
 */
export async function getAttentionItems(req: PayloadRequest): Promise<AttentionItem[]> {
  const { payload } = req
  const adminRoute = payload.config.routes.admin
  const now = new Date()

  const count = async (collection: CollectionSlug, and: Where[] = []) =>
    (await payload.count({ collection, overrideAccess: false, req, where: { and } })).totalDocs

  const withoutPhoto: Where[] = [
    { displayInWebsite: { equals: true } },
    { photo: { exists: false } },
  ]
  const withoutLink: Where[] = [
    { displayInWebsite: { not_equals: false } },
    { doi: { exists: false } },
    { externalUrl: { exists: false } },
    { 'pdf.link': { exists: false } },
    { 'pdf.upload': { exists: false } },
  ]
  // Often only the end year is known, stored as its 1 January, so wait for the year to pass.
  const endedGrants: Where[] = [
    { status: { equals: 'active' } },
    { endDate: { less_than: `${now.getUTCFullYear()}-01-01T00:00:00.000Z` } },
  ]
  const openReview: Where[] = [{ status: { equals: 'open' } }]

  const [labInfo, features] = await Promise.all([readLabInfo(payload), readFeaturesForRequest(req)])
  const [latestNews, photos, links, themes, review, grants] = await Promise.all([
    features.newsItems
      ? payload.find({
          collection: 'news',
          depth: 0,
          limit: 1,
          overrideAccess: false,
          req,
          select: { date: true },
          sort: '-date',
        })
      : null,
    count('team', withoutPhoto),
    count('publications', withoutLink),
    features.researchThemes ? count('research-themes') : null,
    // A Lab set up without the wizard keeps its leftovers under Admin, off the dashboard.
    labInfo.onboardingCompleted ? count('review-items', openReview) : 0,
    features.grants ? count('grants', endedGrants) : 0,
  ])

  const items: AttentionItem[] = []
  const add = (key: string, label: string, href: string) => items.push({ key, label, href })
  const labInfoHref = `${adminRoute}/globals/lab-info`

  if (!labInfo.about) add('about', 'Write your About page', labInfoHref)
  if (!labInfo.email) add('email', 'Set a contact email', labInfoHref)

  const newsDate = latestNews?.docs[0]?.date
  if (newsDate) {
    const then = new Date(newsDate)
    const months =
      (now.getUTCFullYear() - then.getUTCFullYear()) * 12 + now.getUTCMonth() - then.getUTCMonth()
    if (months >= STALE_NEWS_MONTHS) {
      add('news', `No news for ${months} months`, `${listHref(adminRoute, 'news')}/create`)
    }
  }
  if (photos > 0) {
    add(
      'photos',
      `${plural(photos, 'person', 'people')} on the site without a photo`,
      listHref(adminRoute, 'team', withoutPhoto),
    )
  }
  if (themes === 0) {
    add('themes', 'Add your Research Themes', `${listHref(adminRoute, 'research-themes')}/create`)
  }
  if (links > 0) {
    add(
      'links',
      `${plural(links, 'publication', 'publications')} without a DOI, link or PDF`,
      listHref(adminRoute, 'publications', withoutLink),
    )
  }
  if (review > 0) {
    add(
      'review',
      `${plural(review, 'Review Item', 'Review Items')} to work through`,
      listHref(adminRoute, 'review-items', openReview),
    )
  }
  if (grants > 0) {
    add(
      'grants',
      `${plural(grants, 'grant', 'grants')} past the end date, still marked active`,
      listHref(adminRoute, 'grants', endedGrants),
    )
  }
  return items.slice(0, MAX_ITEMS)
}
