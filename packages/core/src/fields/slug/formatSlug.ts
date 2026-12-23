import type { CollectionSlug, FieldHook, PayloadRequest } from 'payload'

// Latin letters NFKD doesn't decompose into a base letter plus an accent.
const LATIN_EXTRAS: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  ħ: 'h',
  ı: 'i',
  ĸ: 'k',
  ł: 'l',
  ŋ: 'ng',
  ŧ: 't',
  þ: 'th',
}
const LATIN_EXTRAS_RE = new RegExp(`[${Object.keys(LATIN_EXTRAS).join('')}]`, 'g')

// A value already in slug form. Stored slugs pass through untouched, so a plain
// edit never changes a record's URL (older slugs can contain `--`).
const SLUG_FORM = /^[a-z0-9_-]+$/

// Accents fold to their base letter (Tomás → tomas) rather than vanishing.
// Scripts with no Latin form (Bengali, Chinese…) produce '', and the site falls
// back to the record ID.
export const formatSlug = (val: string): string =>
  val
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(LATIN_EXTRAS_RE, (c) => LATIN_EXTRAS[c] ?? c)
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')

type SlugSource = string | ((data: Record<string, unknown>) => unknown)

/** `slug`, or `slug-2`, `slug-3`… when another record in the collection already has it. */
async function freeSlug(
  slug: string,
  collection: string,
  ownId: number | string | undefined,
  req: PayloadRequest,
): Promise<string> {
  const { docs } = await req.payload.find({
    collection: collection as CollectionSlug,
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    select: { slug: true },
    where: {
      and: [
        {
          or: [{ slug: { equals: slug } }, { slug: { like: `${slug}-%` } }],
        },
        ...(ownId === undefined ? [] : [{ id: { not_equals: ownId } }]),
      ],
    },
  })
  const taken = new Set(
    docs
      .map((doc) => (doc as { slug?: unknown }).slug)
      .filter((value): value is string => typeof value === 'string'),
  )
  if (!taken.has(slug)) return slug
  for (let n = 2; ; n++) {
    const candidate = `${slug}-${n}`
    if (!taken.has(candidate)) return candidate
  }
}

export const formatSlugHook =
  (source: SlugSource): FieldHook =>
  async ({ collection, data, operation, originalDoc, req, value }) => {
    // When a record is duplicated, `originalDoc` is the one being copied, not this one.
    const stored = operation === 'update' ? originalDoc : undefined
    // A stored slug never moves, even if another record shares it.
    if (value && value === stored?.slug) return value

    const free = (slug: string) =>
      collection ? freeSlug(slug, collection.slug, stored?.id, req) : slug

    if (typeof value === 'string' && SLUG_FORM.test(value)) return free(value)

    // An empty or unusable slug (the admin form sends '') falls through to the fallback.
    const own = typeof value === 'string' ? formatSlug(value) : ''
    if (own) return free(own)

    // On update, rebuild only when the slug was sent empty or the record has no slug
    // and is unlocked, so editing a title never moves a locked slug. A partial API
    // update omits slug and slugLock, so read the stored values too.
    const sentEmpty = typeof value === 'string'
    const current = data?.slug ?? originalDoc?.slug
    const locked = data?.slugLock ?? originalDoc?.slugLock
    if (operation === 'create' || sentEmpty || (!current && !locked)) {
      // A partial update that only empties the slug doesn't carry the title either.
      const record = { ...originalDoc, ...data }
      const fallbackData = typeof source === 'function' ? source(record) : record[source]

      if (fallbackData && typeof fallbackData === 'string') {
        const built = formatSlug(fallbackData)
        if (built) return free(built)
      }
    }

    // Payload keeps the submitted value when a hook returns undefined, so a sent ''
    // is cleared with null rather than stored.
    return typeof value === 'string' ? null : value
  }
