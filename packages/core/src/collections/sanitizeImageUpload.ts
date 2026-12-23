import { writeFile } from 'node:fs/promises'
import { APIError, type CollectionBeforeOperationHook } from 'payload'
import sharp from 'sharp'

import { checkPermission } from '../utilities/checkPermission'
import { MAX_IMAGE_DIMENSION } from './imageLimits'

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

  const image = sharp(file.tempFilePath || file.data, { animated: true })
  const metadata = await image.metadata().catch(() => null)
  // Not an image sharp can read: Payload's own type check accepts or refuses it.
  if (!metadata || metadata.format === 'svg' || metadata.format === 'pdf') return args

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
