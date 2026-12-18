'use client'
import { FieldDescription, FieldError, FieldLabel, useDocumentInfo, useField } from '@payloadcms/ui'
import type { NumberFieldClientProps } from 'payload'
import React, { useEffect, useRef, useState } from 'react'

import { CURRENCY_OPTIONS } from '../../collections/Grants/currencies'
import { useApi } from '../QuickStart'
import './form.scss'

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 20 })

/**
 * A Grant's amount as one line: the currency, the number, or else the words for it. The
 * currency and the words are fields of their own, drawn here (`drawnElsewhere`).
 */
export function AmountField({
  field,
  path: pathFromProps,
  readOnly,
  validate,
}: NumberFieldClientProps) {
  const { id } = useDocumentInfo()
  const { find } = useApi()
  const { disabled, path, setValue, showError, value } = useField<number | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const { setValue: setCurrency, value: currency } = useField<string | null>({
    path: 'amountCurrency',
  })
  const { setValue: setWords, value: words } = useField<string | null>({ path: 'amountLabel' })
  // What is in the box while someone types. Otherwise it shows the number with its commas.
  const [typed, setTyped] = useState<string>()
  const chosen = useRef(false)
  const off = readOnly || disabled

  // A new Grant starts in the currency of the Lab's newest one.
  useEffect(() => {
    if (id) return
    let current = true
    void find<{ amountCurrency?: string | null }>(
      'grants',
      {
        limit: '1',
        sort: '-startDate',
        'select[amountCurrency]': 'true',
        'where[amountValue][exists]': 'true',
      },
      'failed',
    ).then(({ data }) => {
      const last = data?.docs[0]?.amountCurrency
      // Nobody typed this, so leaving the form shouldn't warn about losing it.
      if (current && last && !chosen.current) setCurrency(last, true)
    })
    return () => {
      current = false
    }
    // `find` and `setCurrency` are new functions on every render, and do the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [id])

  const type = (text: string) => {
    // "5 lac" belongs in the words box. Reading it as 5 would be wrong.
    if (/[\p{L}-]/u.test(text)) return
    const clean = text.replace(/[^\d.,]/g, '')
    const number = Number(clean.replaceAll(',', ''))
    if (Number.isNaN(number) && clean !== '.') return
    setTyped(clean)
    setValue(/\d/.test(clean) ? number : null)
  }

  return (
    <div
      className={`field-type labkit-amount${showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
    >
      <FieldLabel
        htmlFor="labkit-amount"
        label={field.label}
        path={path}
        required={field.required}
      />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <div className="labkit-amount__line">
          <div className="labkit-amount__money">
            <span className="labkit-amount__currency">
              <span aria-hidden>{currency || 'Currency'}</span>
              <select
                aria-label="Currency"
                disabled={off}
                onChange={(event) => {
                  chosen.current = true
                  setCurrency(event.target.value)
                }}
                value={currency ?? ''}
              >
                {!currency && <option value="">Currency</option>}
                {CURRENCY_OPTIONS.map((option) => (
                  // Node and the browser can have different names for a currency.
                  <option key={option.value} suppressHydrationWarning value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </span>
            <input
              autoComplete="off"
              className="form-input"
              disabled={off}
              id="labkit-amount"
              inputMode="decimal"
              onBlur={() => setTyped(undefined)}
              onChange={(event) => type(event.target.value)}
              placeholder="500,000"
              value={typed ?? (typeof value === 'number' ? grouped.format(value) : '')}
            />
          </div>
          <label htmlFor="labkit-amount-words">or in words</label>
          <input
            className="form-input"
            disabled={off}
            id="labkit-amount-words"
            onChange={(event) => setWords(event.target.value || null)}
            placeholder="5 lac"
            value={words ?? ''}
          />
        </div>
      </div>
      {typeof value === 'number' && words && (
        <p className="labkit-note">The site shows the number. The words are only kept here.</p>
      )}
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
