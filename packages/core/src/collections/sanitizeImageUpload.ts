import { writeFile } from 'node:fs/promises'
import { APIError, type CollectionBeforeOperationHook } from 'payload'
import sharp from 'sharp'

import { checkPermission } from '../utilities/checkPermission'
import { MAX_IMAGE_DIMENSION } from './imageLimits'

const MAX_INPUT_PIXELS = 50_000_000
const MAX_ANIMATED_PAGES = 100
/** Only raster formats permitted by Media.ts; other formats fall through to Payload's mimeTypes check. */
const SANITIZED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif'])

/**
 * Replaces an uploaded image with an upright WebP of at most 2560px and no metadata,
 * before Payload sees it.
 *
 * Payload keeps the file it receives as `original`, to re-crop from, and stores it next to
 * the resized main file. On Vercel Blob both have a public URL, so an untouched phone photo
 * would publish its GPS position. `beforeOperation` is the only hook that runs before Payload
 * takes that copy. The cost is that the camera file isn't kept: a re-crop starts from this one.
 *
 * The type comes from the bytes, not the declared type. SVGs and PDFs are left alone.
 */
export const sanitizeImageUpload: CollectionBeforeOperationHook = async ({
  args,
  operation,
  overrideAccess,
  req,
}) => {
  const file = req.file
  if (!file || (operation !== 'create' && operation !== 'update')) return args
  // Access control runs after this hook. Don't decode images for a request it will refuse.
  if (!overrideAccess && !checkPermission('canManageContent', req.user)) return args

  const image = sharp(file.tempFilePath || file.data, {
    animated: true,
    limitInputPixels: MAX_INPUT_PIXELS,
  })
  const metadata = await image.metadata().catch(() => null)
  // Leave non-raster or disallowed formats untouched so Payload's mimeTypes check accepts or rejects them.
  if (!metadata || !metadata.format || !SANITIZED_FORMATS.has(metadata.format)) return args

  const pages = metadata.pages ?? 1
  const frameHeight = metadata.pageHeight ?? metadata.height ?? 0
  const totalPixels = (metadata.width ?? 0) * frameHeight * pages
  if (pages > MAX_ANIMATED_PAGES || totalPixels > MAX_INPUT_PIXELS) {
    throw new APIError('This image exceeds the maximum supported dimensions or frame count.', 400)
  }

  const { data, info } = await image
    .rotate()
    .resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    })
    // Above the main file's quality, which is encoded again from this one.
    .webp({ quality: 90 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw new APIError('This image could not be read. Export it again and retry.', 400)
    })

  // The admin's crop size is in pixels of the file the editor picked, so scale it along.
  const edits = req.query?.uploadEdits as
    | { widthInPixels?: number | string; heightInPixels?: number | string }
    | undefined
  const uprightWidth = metadata.autoOrient?.width ?? metadata.width
  const widthInPixels = Number(edits?.widthInPixels)
  const heightInPixels = Number(edits?.heightInPixels)
  if (
    edits &&
    Number.isFinite(widthInPixels) &&
    widthInPixels > 0 &&
    Number.isFinite(heightInPixels) &&
    heightInPixels > 0 &&
    typeof uprightWidth === 'number' &&
    uprightWidth > 0 &&
    info.width < uprightWidth
  ) {
    const scale = info.width / uprightWidth
    edits.widthInPixels = Math.floor(widthInPixels * scale)
    edits.heightInPixels = Math.floor(heightInPixels * scale)
  }

  if (file.tempFilePath) await writeFile(file.tempFilePath, data)
  req.file = {
    ...file,
    name: `${file.name.replace(/\.[^.]*$/, '')}.webp`,
    data: file.tempFilePath ? file.data : data,
    mimetype: 'image/webp',
    size: data.length,
  }
  return args
}
