/**
 * Route handler that gets the title as parameter and generates the OG Image
 */
import localization from '@labkit/core/localization'
import generateOGImage from '@/utilities/generateOGImage'
import { NextRequest } from 'next/server'

const MAX_TITLE_LENGTH = 160
const ALLOWED_LOCALES = new Set<string>(
  localization.locales.map((locale) => (typeof locale === 'string' ? locale : locale.code)),
)

export async function GET(req: NextRequest) {
  const rawTitle = req.nextUrl.searchParams.get('title')
  const title = rawTitle ? rawTitle.trim().slice(0, MAX_TITLE_LENGTH) : null
  const rawLocale = req.nextUrl.searchParams.get('locale')
  const locale =
    rawLocale && ALLOWED_LOCALES.has(rawLocale) ? rawLocale : localization.defaultLocale

  const response = await generateOGImage({ title, locale })
  response.headers.set('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')
  return response
}
