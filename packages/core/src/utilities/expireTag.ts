import { revalidateTag } from 'next/cache'

/**
 * `revalidateTag`, for save hooks. Scripts and the `payload-mcp` command save outside a
 * Next.js request, where there is no cache to expire and `revalidateTag` throws, which would
 * report a save that worked as failed.
 */
export function expireTag(tag: string) {
  try {
    revalidateTag(tag, 'max')
  } catch (error) {
    if (!String(error).includes('static generation store missing')) throw error
  }
}
