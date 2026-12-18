import type { CollectionSlug, PayloadRequest, SanitizedPermissions, Where } from 'payload'

import { needsLink } from '../collections/Publications/withoutLink'
import { readFeaturesForRequest } from '../globals/Features/features'
import { readLabInfo } from '../onboarding/status'
import { TO_DO_PATH } from './paths'

export interface AttentionItem {
  key: string
  label: string
  href: string
  /** Done on the To do page itself, rather than on a page it links to. */
  onPage?: boolean
}

const STALE_NEWS_MONTHS = 6

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** People on the site a photo could still be added for. */
export const needsPhoto: Where[] = [
  { displayInWebsite: { equals: true } },
  { photo: { exists: false } },
  { noPhoto: { not_equals: true } },
]

/** Often only the end year is known, stored as its 1 January, so wait for the year to pass. */
export const endedGrants = (): Where[] => [
  { status: { equals: 'active' } },
  { endDate: { less_than: `${new Date().getUTCFullYear()}-01-01T00:00:00.000Z` } },
]

/** Papers that came out after the newest News Item, so visitors were never told. */
export const publishedSince = (date: string): Where[] => [
  { displayInWebsite: { not_equals: false } },
  { status: { in: ['published', 'preprint'] } },
  { publicationDate: { greater_than: date } },
]

/** Whole months from a date to now. Zero for one still to come. */
export const monthsSince = (date: string) => {
  const [now, then] = [new Date(), new Date(date)]
  const months =
    (now.getUTCFullYear() - then.getUTCFullYear()) * 12 + now.getUTCMonth() - then.getUTCMonth()
  return Math.max(0, months)
}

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
 * data, so it drops off by itself once the work is done. Only `noLink` and `noPhoto` are
 * stored, for a gap that will never be filled. Only what this person may fix.
 */
export async function getAttentionItems(
  req: PayloadRequest,
  permissions?: SanitizedPermissions,
): Promise<AttentionItem[]> {
  const { payload } = req
  const adminRoute = payload.config.routes.admin
  const may = permissions?.collections
  const mayEditLab = permissions?.globals?.['lab-info']?.update

  const count = async (collection: CollectionSlug, and: Where[] = []) =>
    (await payload.count({ collection, overrideAccess: false, req, where: { and } })).totalDocs

  const openReview: Where[] = [{ status: { equals: 'open' } }]

  const [labInfo, features] = await Promise.all([readLabInfo(payload), readFeaturesForRequest(req)])
  const [latestNews, photos, links, themes, review, grants] = await Promise.all([
    features.newsItems && may?.news?.create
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
    may?.team?.update ? count('team', needsPhoto) : 0,
    may?.publications?.update ? count('publications', needsLink) : 0,
    features.researchThemes && may?.['research-themes']?.create ? count('research-themes') : null,
    // A Lab set up without the wizard keeps its leftovers under Admin, off the dashboard.
    labInfo.onboardingCompleted && may?.['review-items']?.update
      ? count('review-items', openReview)
      : 0,
    features.grants && may?.grants?.update ? count('grants', endedGrants()) : 0,
  ])

  const items: AttentionItem[] = []
  const add = (key: string, label: string, href: string) => items.push({ key, label, href })
  const addOnPage = (key: string, label: string, section: string) =>
    items.push({ key, label, href: `${adminRoute}${TO_DO_PATH}#${section}`, onPage: true })
  const labInfoHref = `${adminRoute}/globals/lab-info`

  if (mayEditLab && !labInfo.about) add('about', 'Write your About page', labInfoHref)
  if (mayEditLab && !labInfo.email) add('email', 'Set a contact email', labInfoHref)

  const newsDate = latestNews?.docs[0]?.date
  if (newsDate) {
    const papers = await count('publications', publishedSince(newsDate))
    const months = monthsSince(newsDate)
    if (papers > 0) addOnPage('news', `${plural(papers, 'paper', 'papers')} to announce`, 'news')
    else if (months >= STALE_NEWS_MONTHS) {
      add('news', `No news for ${months} months`, `${listHref(adminRoute, 'news')}/create`)
    }
  }
  if (grants > 0) addOnPage('grants', `${plural(grants, 'grant', 'grants')} may be over`, 'grants')
  if (links > 0) {
    addOnPage('links', `${plural(links, 'paper', 'papers')} without a link`, 'details')
  }
  if (photos > 0) {
    addOnPage('photos', `${plural(photos, 'person', 'people')} without a photo`, 'details')
  }
  if (themes === 0) {
    add('themes', 'Add your Research Themes', `${listHref(adminRoute, 'research-themes')}/create`)
  }
  if (review > 0) {
    add(
      'review',
      `${plural(review, 'Review Item', 'Review Items')} to work through`,
      listHref(adminRoute, 'review-items', openReview),
    )
  }
  return items
}
