'use client'
import type { DateFieldClientProps } from 'payload'
import { DateTimeField, useFormFields } from '@payloadcms/ui'
import React from 'react'

/**
 * A date picker that offers only what the record's `datePrecision` says is known. A
 * year-only date is stored as 1 January; showing that day would state something untrue.
 */
export function PreciseDateField(props: DateFieldClientProps) {
  const precision = useFormFields(([fields]) => fields.datePrecision?.value)
  const date =
    precision === 'year'
      ? {
          displayFormat: 'yyyy',
          overrides: { showMonthYearPicker: false, showYearPicker: true },
          pickerAppearance: 'monthOnly' as const,
        }
      : precision === 'month'
        ? { displayFormat: 'MMMM yyyy', pickerAppearance: 'monthOnly' as const }
        : { displayFormat: 'd MMMM yyyy', pickerAppearance: 'dayOnly' as const }

  return (
    <DateTimeField
      {...props}
      field={{ ...props.field, admin: { ...props.field.admin, date } } as typeof props.field}
      // The picker keeps its first format, so a new precision needs a new picker.
      key={String(precision)}
    />
  )
}
