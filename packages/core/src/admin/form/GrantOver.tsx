'use client'
import { useField, useFormFields } from '@payloadcms/ui'
import React from 'react'

import { checkDateText, type Precision, printedDate } from '../../fields/dateText'
import './form.scss'

/** Whether all of the year, month or day has passed, whichever of them is known. */
const hasPassed = (end: Date, precision: Precision) => {
  const [year, month, day] = [end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()]
  const next =
    precision === 'day'
      ? Date.UTC(year, month, day + 1)
      : precision === 'month'
        ? Date.UTC(year, month + 1)
        : Date.UTC(year + 1, 0)
  return next <= Date.now()
}

/** Asks about a Grant still marked active after its end date. Never changes it unasked. */
export function GrantOver() {
  const endDate = useFormFields(([fields]) => fields.endDate?.value as string | undefined)
  const precision = useFormFields(
    ([fields]) => (fields.datePrecision?.value as Precision | undefined) ?? 'year',
  )
  const { disabled, setValue, value: status } = useField<string | null>({ path: 'status' })

  // Text the date box couldn't read stays in the field until it is put right.
  const end = endDate && checkDateText()(endDate) === true ? new Date(endDate) : undefined
  const over = status === 'active' && end && hasPassed(end, precision)

  return (
    <div aria-live="polite" className="labkit-grant-over">
      {over && (
        <p>
          It ended {precision === 'day' ? 'on' : 'in'} {printedDate(end.toISOString(), precision)}.{' '}
          <button
            className="labkit-link"
            disabled={disabled}
            onClick={() => {
              setValue('completed')
              // This button is about to go, and would take the keyboard's place with it.
              document.querySelector<HTMLElement>('#field-status input[value="completed"]')?.focus()
            }}
            type="button"
          >
            Mark it completed
          </button>
        </p>
      )}
    </div>
  )
}
