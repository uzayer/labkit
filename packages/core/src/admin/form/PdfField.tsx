'use client'
import { FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { GroupFieldClientProps } from 'payload'
import React, { useEffect, useRef, useState } from 'react'

import { messageOf, useSave } from '../../dashboard/useSave'
import { useApi } from '../QuickStart'
import './form.scss'

type Stored = { id: string; filename?: string | null; url?: string | null }

/**
 * A link to a PDF or the file itself, in one box. The group's `type` says which of the two
 * counts, so it follows whichever was given last.
 */
export function PdfField({ field, path: group, readOnly }: GroupFieldClientProps) {
  const { setValue: setType } = useField<string>({ path: `${group}.type` })
  const link = useField<string | null>({ path: `${group}.link` })
  const file = useField<string | null>({ path: `${group}.upload` })
  const { find } = useApi()
  const save = useSave()
  const input = useRef<HTMLInputElement>(null)
  const [known, setKnown] = useState<Stored>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const off = readOnly || link.disabled || busy
  const id = `field-${group}__link`
  const label = typeof field.label === 'string' ? field.label : 'PDF'

  useEffect(() => {
    if (!file.value || known?.id === file.value) return
    let current = true
    void find<Stored>('media', { 'where[id][equals]': file.value, limit: '1' }, 'failed').then(
      ({ data }) => {
        if (current && data?.docs[0]) setKnown(data.docs[0])
      },
    )
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [file.value, known?.id])

  const upload = async (chosen?: File) => {
    if (!chosen) return
    if (chosen.type !== 'application/pdf') return setProblem('That isn’t a PDF.')
    setBusy(true)
    setProblem('')
    try {
      const form = new FormData()
      form.append('file', chosen)
      form.append('_payload', '{}')
      file.setValue(await save('POST', '/media', form))
      link.setValue(null)
      setType('upload')
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }

  const shown = known?.id === file.value ? known : undefined

  return (
    <div
      className={`field-type labkit-pdf${link.showError ? ' error' : ''}`}
      id={`field-${group}`}
      style={field.admin?.width ? ({ '--field-width': field.admin.width } as never) : undefined}
    >
      <FieldLabel htmlFor={id} label={label} path={group} />
      <div className="field-type__wrap">
        <FieldError path={`${group}.link`} showError={link.showError} />
        <div className="labkit-pdf__box">
          {file.value ? (
            <a href={shown?.url ?? undefined} rel="noopener" target="_blank">
              {shown?.filename ?? '…'}
            </a>
          ) : (
            <input
              className="form-input"
              disabled={off}
              id={id}
              onChange={(event) => {
                link.setValue(event.target.value || null)
                setType('link')
              }}
              placeholder="Paste a link"
              type="text"
              value={link.value ?? ''}
            />
          )}
          {file.value ? (
            <button
              className="labkit-link"
              disabled={off}
              onClick={() => {
                file.setValue(null)
                setType('link')
              }}
              type="button"
            >
              Remove
            </button>
          ) : (
            <button
              className="labkit-link"
              disabled={off}
              onClick={() => input.current?.click()}
              type="button"
            >
              {busy ? 'Uploading…' : 'Upload a file'}
            </button>
          )}
        </div>
        <input
          accept="application/pdf"
          aria-label="Choose a PDF"
          hidden
          onChange={(event) => {
            void upload(event.target.files?.[0])
            event.target.value = ''
          }}
          ref={input}
          type="file"
        />
      </div>
      <p aria-live="polite" className="labkit-problem">
        {problem}
      </p>
    </div>
  )
}
