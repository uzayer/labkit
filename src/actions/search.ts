'use server'

import { getPayload, PaginatedDocs } from 'payload'
import config from '@payload-config'
import { Search } from '@/payload-types'

const configPromise = config
const SEARCH_ERROR = 'Search unavailable'
const SEARCH_ERROR_MESSAGE = 'Search is temporarily unavailable. Please try again later.'

function logSearchEvent(
  level: 'warn' | 'error',
  event: string,
  metadata?: Record<string, unknown>,
) {
  console[level](`[search] ${event}`, metadata ?? {})
}

function matchesSearchQuery(doc: Search, query: string): boolean {
  const queryLower = query.toLowerCase()
  const title = (doc.title || '').toLowerCase()
  const extractedText = (doc.meta?.extractedText || '').toLowerCase()
  const metaTitle = (doc.meta?.title || '').toLowerCase()
  const metaDescription = (doc.meta?.description || '').toLowerCase()

  return (
    title.includes(queryLower) ||
    extractedText.includes(queryLower) ||
    metaTitle.includes(queryLower) ||
    metaDescription.includes(queryLower)
  )
}

function toSearchResult(doc: Search): SearchResult {
  const collection = doc.doc?.relationTo || 'pages'
  const slug = doc.slug || ''
  const url = collection === 'posts' ? `/posts/${slug}` : `/${slug}`
  const categories =
    doc.categories
      ?.filter(
        (
          category,
        ): category is { relationTo?: string | null; id?: string | null; title?: string | null } =>
          Boolean(category?.relationTo && category?.id && category?.title),
      )
      .map((category) => ({
        relationTo: category.relationTo!,
        id: category.id!,
        title: category.title!,
      })) || undefined

  return {
    id: doc.id,
    title: doc.title || doc.meta?.title || '',
    description: doc.meta?.description || '',
    slug,
    url,
    type: collection,
    meta: doc.meta,
    categories,
    updatedAt: doc.updatedAt,
  }
}

export interface SearchResult {
  id: string
  title: string
  description?: string
  slug: string
  url: string
  type: string
  meta?: Search['meta']
  categories?: Array<{
    relationTo: string
    id: string
    title: string
  }>
  updatedAt?: string
}

export interface SearchResponse {
  results: SearchResult[]
  totalDocs: number
  error?: string
  message?: string
}

function getFallbackFetchLimit(limit: number): number {
  return Math.min(Math.max(limit * 3, limit), 50)
}

function shouldUseInMemoryFallback(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : ''

  return ['contains', 'field', 'operator', 'path', 'query', 'where', 'search'].some((term) =>
    message.includes(term),
  )
}

function searchFailure(): SearchResponse {
  return {
    error: SEARCH_ERROR,
    message: SEARCH_ERROR_MESSAGE,
    results: [],
    totalDocs: 0,
  }
}

const MAX_SEARCH_LIMIT = 50
const MAX_QUERY_LENGTH = 200

export async function search(query?: string, limit: number = 10): Promise<SearchResponse> {
  const safeLimit = Math.min(Math.max(Math.trunc(Number(limit)) || 10, 1), MAX_SEARCH_LIMIT)
  const boundedQuery = typeof query === 'string' ? query.trim().slice(0, MAX_QUERY_LENGTH) : ''

  try {
    // If no query, return recent items (initial results)
    if (boundedQuery.length === 0) {
      const payload = await getPayload({ config: configPromise })

      try {
        const recentResults = await payload.find({
          collection: 'search',
          overrideAccess: false,
          limit: Math.min(safeLimit, 5),
          sort: '-updatedAt',
        })

        const results: SearchResult[] = recentResults.docs.map(toSearchResult)

        return {
          results,
          totalDocs: recentResults.totalDocs,
        }
      } catch (error) {
        logSearchEvent('error', 'recent_results_failed', { error })
        return searchFailure()
      }
    }

    const payload = await getPayload({ config: configPromise })

    // Check if search collection exists
    const collections = payload.config.collections.map((col) => col.slug)
    if (!collections.includes('search')) {
      logSearchEvent('error', 'collection_missing')
      return searchFailure()
    }

    // Search in the search collection
    let searchResults: PaginatedDocs<Search>
    try {
      searchResults = await payload.find({
        collection: 'search',
        overrideAccess: false,
        limit: Math.min(safeLimit * 2, MAX_SEARCH_LIMIT * 2),
        where: {
          or: [
            {
              title: {
                contains: boundedQuery,
              },
            },
            {
              'meta.extractedText': {
                contains: boundedQuery,
              },
            },
            {
              'meta.description': {
                contains: boundedQuery,
              },
            },
          ],
        },
        sort: ['-priority', '-updatedAt'],
      })
    } catch (queryError) {
      if (!shouldUseInMemoryFallback(queryError)) {
        throw queryError
      }

      const fallbackLimit = getFallbackFetchLimit(safeLimit)
      logSearchEvent('warn', 'using_in_memory_fallback', {
        fallbackLimit,
        queryError,
      })

      const allResults = await payload.find({
        collection: 'search',
        overrideAccess: false,
        limit: fallbackLimit,
        sort: ['-updatedAt'],
      })

      const matchingDocs = allResults.docs.filter((doc) => matchesSearchQuery(doc, boundedQuery))
      searchResults = {
        ...allResults,
        docs: matchingDocs.slice(0, safeLimit),
        totalDocs: matchingDocs.length,
      }
    }

    // Transform results to include collection type and URL
    const results: SearchResult[] = searchResults.docs.slice(0, safeLimit).map(toSearchResult)

    return {
      results,
      totalDocs: searchResults.totalDocs,
    }
  } catch (error) {
    logSearchEvent('error', 'search_failed', { error, limit: safeLimit })
    return searchFailure()
  }
}
