import type { Media } from '@/payload-types'

/**
 * A resized copy of a Media image, or null where there's none: a small image
 * and an SVG have no variants. Payload cuts variants from the uncropped
 * original, so a cropped image has none that show what the editor chose.
 */
export function mediaVariant(media: Media, name: 'avatar' | 'card') {
  const variant = media._transforms?.crop ? null : media.variants?.[name]
  return variant?.url ? variant : null
}
