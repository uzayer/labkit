'use client'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  useConfig,
  useField,
  useListDrawer,
} from '@payloadcms/ui'
import type { UploadFieldClientProps } from 'payload'
import React, { useEffect, useRef, useState } from 'react'

import { messageOf, useSave } from '../../dashboard/useSave'
import { useApi } from '../QuickStart'
import './form.scss'

// What Media takes. Named one by one, an iPhone turns its HEIC photos into JPEGs by itself.
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']

type Media = {
  id: string
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  thumbnailURL?: string | null
  url?: string | null
}

type Props = UploadFieldClientProps & {
  /** The record's own name describes the image (a person, a logo), so nobody is asked to. */
  describesItself?: boolean
  /** `face` is a portrait, `wide` a landscape photo, `logo` is shown whole. */
  shape: 'face' | 'logo' | 'wide'
}

/** An image you click, or drop a file on. Uploads at once, without Payload's media form. */
export function PhotoField({
  describesItself,
  field,
  path: pathFromProps,
  readOnly,
  shape,
  validate,
}: Props) {
  const { config } = useConfig()
  const { find } = useApi()
  const save = useSave()
  const { disabled, path, setValue, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const input = useRef<HTMLInputElement>(null)
  const [media, setMedia] = useState<Media>()
  const [over, setOver] = useState(false)
  const [preview, setPreview] = useState<string>()
  const [problem, setProblem] = useState('')
  const [ListDrawer, , { closeDrawer, openDrawer }] = useListDrawer({
    collectionSlugs: ['media'],
    uploads: true,
    filterOptions: { media: { mimeType: { contains: 'image' } } },
  })
  const off = readOnly || disabled
  const busy = Boolean(preview)

  useEffect(() => {
    if (!value || media?.id === value) return
    let current = true
    void find<Media>('media', { 'where[id][equals]': value, limit: '1' }, 'failed').then(
      ({ data }) => {
        if (current && data?.docs[0]) setMedia(data.docs[0])
      },
    )
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [media?.id, value])

  const upload = async (file?: File) => {
    if (!file || off || busy) return
    if (!TYPES.includes(file.type)) {
      return setProblem('Use a JPG, PNG, WebP, GIF or SVG image.')
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    setProblem('')
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('_payload', '{}')
      setValue(await save('POST', '/media', form))
    } catch (error) {
      setProblem(messageOf(error))
    }
    setPreview(undefined)
    URL.revokeObjectURL(url)
  }

  const describe = async (alt: string) => {
    if (!media || alt === (media.alt ?? '')) return
    try {
      await save('PATCH', `/media/${media.id}`, { alt })
      setMedia({ ...media, alt })
      setProblem('')
    } catch (error) {
      setProblem(messageOf(error))
    }
  }

  const shown = value && media?.id === value ? media : undefined
  const src = preview ?? shown?.thumbnailURL ?? shown?.url
  const label = typeof field.label === 'string' ? field.label : field.name

  return (
    <div
      className={`field-type labkit-photo labkit-photo--${shape}${showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
    >
      <FieldLabel as="span" label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <button
          aria-busy={busy}
          aria-label={value ? `Replace the ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
          className="labkit-photo__slot"
          data-over={over || undefined}
          disabled={off}
          onClick={() => input.current?.click()}
          onDragLeave={() => setOver(false)}
          onDragOver={(event) => {
            event.preventDefault()
            setOver(true)
          }}
          onDrop={(event) => {
            event.preventDefault()
            setOver(false)
            void upload(event.dataTransfer.files[0])
          }}
          type="button"
        >
          {src ? (
            <img alt="" src={src} />
          ) : (
            <span>{value ? (shown?.filename ?? '…') : 'Click or drop a file'}</span>
          )}
        </button>
        <input
          accept={TYPES.join(',')}
          hidden
          onChange={(event) => {
            void upload(event.target.files?.[0])
            event.target.value = ''
          }}
          ref={input}
          type="file"
        />
        <div className="labkit-photo__actions">
          {!off && (
            <button className="labkit-link" onClick={openDrawer} type="button">
              Choose from Media
            </button>
          )}
          {value && !off && (
            <button className="labkit-link" onClick={() => setValue(null)} type="button">
              Remove
            </button>
          )}
        </div>
      </div>
      {shown && !describesItself && (
        <label className="labkit-photo__alt">
          What does it show?
          <input
            className="form-input"
            defaultValue={shown.alt ?? ''}
            disabled={off}
            key={shown.id}
            onBlur={(event) => void describe(event.target.value.trim())}
            placeholder="For people who can’t see it"
          />
        </label>
      )}
      <p aria-live="polite" className="labkit-problem">
        {busy ? <span className="labkit-visually-hidden">Uploading</span> : problem}
      </p>
      <FieldDescription description={field.admin?.description} path={path} />
      <ListDrawer
        allowCreate={false}
        onSelect={({ doc }) => {
          setValue(doc.id)
          closeDrawer()
        }}
        selectedCollection={config.collections.find(({ slug }) => slug === 'media')?.slug}
      />
    </div>
  )
}
