'use client'
import { toast } from '@payloadcms/ui'
import React, { useEffect } from 'react'

import { MAX_IMAGE_DIMENSION } from '../collections/imageLimits'

/** Vercel refuses a request over 4.5 MB. This leaves room for the form around the file. */
const MAX_BYTES = 4_000_000

const isLargePhoto = (file: File) =>
  file.size > MAX_BYTES && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9))

const acceptsType = (accept: string, type: string) => {
  if (!accept.trim()) return true
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const [group] = type.split('/')
  return tokens.some((token) => token === type || token === `${group}/*`)
}

/** The photo at the size the server would store anyway, or the same file if that can't be done. */
const shrink = async (file: File, accept = ''): Promise<File> => {
  if (!isLargePhoto(file)) return file
  try {
    const bitmap = await createImageBitmap(file)
    let canvas: HTMLCanvasElement
    try {
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height))
      canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const context = canvas.getContext('2d')
      if (!context) return file
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    } finally {
      bitmap.close()
    }

    const preferWebp = acceptsType(accept, 'image/webp')
    const preferJpeg = acceptsType(accept, 'image/jpeg')
    let blob = await encode(canvas, preferWebp ? 'image/webp' : file.type)
    // Safari can't write WebP and hands back a PNG, which keeps transparency but is big for a photo.
    if (
      preferJpeg &&
      blob?.type === 'image/png' &&
      (file.type === 'image/jpeg' || blob.size > MAX_BYTES)
    ) {
      blob = await encode(canvas, 'image/jpeg')
    }
    if (!blob || !acceptsType(accept, blob.type) || blob.size >= file.size) return file
    const name = `${file.name.replace(/\.[^.]*$/, '')}.${blob.type.split('/')[1]}`
    return new File([blob], name, { type: blob.type, lastModified: file.lastModified })
  } catch {
    return file
  }
}

/**
 * Makes photos too big for Vercel smaller before the admin sees them.
 *
 * Payload has no hook between picking a file and using it, so this holds back the browser's own
 * `change` or `drop` event and sends it again with the smaller files. That covers single and bulk
 * uploads, and the crop tool works on the photo that is really uploaded. The server still strips
 * metadata and resizes (sanitizeImageUpload).
 */
export function ShrinkLargePhotos({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    const resent = new WeakSet<Event>()
    const latestRun = new WeakMap<EventTarget, number>()

    const onFiles = (event: Event) => {
      if (resent.has(event)) return
      const { target } = event
      const input = target instanceof HTMLInputElement && target.type === 'file' ? target : null
      const files = [
        ...((event instanceof DragEvent ? event.dataTransfer?.files : input?.files) ?? []),
      ]
      if (!target || !files.some(isLargePhoto)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const runId = (latestRun.get(target) ?? 0) + 1
      latestRun.set(target, runId)

      void (async () => {
        const notice = toast.loading('Making large photos smaller…')
        const transfer = new DataTransfer()
        try {
          // One at a time: a decoded phone photo takes tens of megabytes of memory.
          for (const file of files) transfer.items.add(await shrink(file, input?.accept ?? ''))
        } finally {
          toast.dismiss(notice)
        }
        if (latestRun.get(target) !== runId) return

        if (input) input.files = transfer.files
        const again = input
          ? new Event('change', { bubbles: true })
          : new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
        resent.add(again)
        target.dispatchEvent(again)
      })()
    }

    // Capturing on window runs before any of the admin's own listeners.
    window.addEventListener('change', onFiles, true)
    window.addEventListener('drop', onFiles, true)
    return () => {
      window.removeEventListener('change', onFiles, true)
      window.removeEventListener('drop', onFiles, true)
    }
  }, [])

  return children
}
