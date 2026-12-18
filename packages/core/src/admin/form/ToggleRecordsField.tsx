'use client'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RelationshipField,
  useField,
} from '@payloadcms/ui'
import type { RelationshipFieldClientProps } from 'payload'
import React, { useEffect, useId, useState } from 'react'

import { useApi } from '../QuickStart'
import './form.scss'

const MOST = 24

type Found = { id: string; name?: string; title?: string }

/**
 * A list of records short enough to show whole, like research themes: click the ones that
 * apply. A Lab with more of them than fit gets Payload's search box.
 */
export function ToggleRecordsField(props: RelationshipFieldClientProps) {
  const { field, path: pathFromProps, readOnly, validate } = props
  const collection = String(field.relationTo)
  const id = useId()
  const { find } = useApi()
  const [found, setFound] = useState<Found[] | 'many' | null>(null)
  const { disabled, path, setValue, showError, value } = useField<string[] | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })

  useEffect(() => {
    let current = true
    void find<Found>(
      collection,
      { limit: String(MOST + 1), sort: 'title', 'select[title]': 'true' },
      'failed',
    ).then(({ data }) => {
      if (current) setFound(!data || data.docs.length > MOST ? 'many' : data.docs)
    })
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [collection])

  if (found === 'many' || found?.length === 0) return <RelationshipField {...props} />

  const chosen = value ?? []
  return (
    <div className="field-type labkit-choice" id={`field-${path.replace(/\./g, '__')}`}>
      <span id={id}>
        <FieldLabel as="span" label={field.label} path={path} required={field.required} />
      </span>
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <div aria-busy={!found} aria-labelledby={id} className="labkit-chips" role="group">
          {(found ?? []).map((record) => (
            <label className="labkit-chip" key={record.id}>
              <input
                checked={chosen.includes(record.id)}
                disabled={readOnly || disabled}
                onChange={(event) =>
                  setValue(
                    event.target.checked
                      ? [...chosen, record.id]
                      : chosen.filter((one) => one !== record.id),
                  )
                }
                type="checkbox"
              />
              <span>{record.title ?? record.name}</span>
            </label>
          ))}
        </div>
      </div>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
