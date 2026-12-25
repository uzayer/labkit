import { mediaVariant } from '@/lib/site/media-variant'
import type { Media } from '@/payload-types'
import { cn } from '@/utils'

/**
 * A Media image at its own proportions. Offers the 800px `card` variant next to
 * the full file where there is one (see mediaVariant).
 */
export function MediaImage({
  media,
  sizes,
  priority = false,
  className,
}: {
  media: Media
  sizes: string
  priority?: boolean
  className?: string
}) {
  const card = mediaVariant(media, 'card')
  const srcSet =
    card?.url && card.width && media.width && media.width > card.width
      ? `${card.url} ${card.width}w, ${media.url} ${media.width}w`
      : undefined
  return (
    <img
      src={media.url ?? undefined}
      srcSet={srcSet}
      sizes={srcSet && sizes}
      alt={media.alt ?? ''}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={cn('w-full rounded-md', className)}
    />
  )
}
