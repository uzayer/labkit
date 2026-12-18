import type { Media } from '@/payload-types'
import { cn } from '@/utils'

/**
 * A Media image at its own proportions. Offers the 800px `card` variant next to
 * the full file where there is one; a small image or an SVG has no variant.
 */
export function MediaImage({
  media,
  sizes,
  className,
}: {
  media: Media
  sizes: string
  className?: string
}) {
  const card = media.variants?.card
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
      className={cn('w-full rounded-md', className)}
    />
  )
}
