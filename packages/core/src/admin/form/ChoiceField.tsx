'use client'
import { getTranslation } from '@payloadcms/translations'
import { FieldDescription, FieldError, FieldLabel, useField, useTranslation } from '@payloadcms/ui'
import type { OptionObject, SelectFieldClientProps } from 'payload'
import React, { useId } from 'react'

import './form.scss'

/** A select with its options laid out, so choosing takes one click and nothing is hidden. */
export function ChoiceField({
  field,
  path: pathFromProps,
  readOnly,
  validate,
}: SelectFieldClientProps) {
  const id = useId()
  const { i18n } = useTranslation()
  const { disabled, path, setValue, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const options = field.options.map((option): OptionObject =>
    typeof option === 'string' ? { label: option, value: option } : option,
  )
  const off = readOnly || disabled

  return (
    <div
      className={`field-type labkit-choice${showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
      style={field.admin?.width ? ({ '--field-width': field.admin.width } as never) : undefined}
    >
      <span id={id}>
        <FieldLabel as="span" label={field.label} path={path} required={field.required} />
      </span>
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <div
          aria-labelledby={id}
          aria-required={field.required}
          className="labkit-chips"
          role="radiogroup"
        >
          {options.map((option) => (
            <label className="labkit-chip" key={option.value}>
              <input
                checked={value === option.value}
                disabled={off}
                name={`${id}-${path}`}
                onChange={() => setValue(option.value)}
                // An optional select can be emptied, so clicking its answer again does that.
                // A `radio` field never could be.
                onClick={() =>
                  !field.required &&
                  (field.type as string) !== 'radio' &&
                  value === option.value &&
                  setValue(null)
                }
                type="radio"
                value={option.value}
              />
              <span>{getTranslation(option.label, i18n)}</span>
            </label>
          ))}
        </div>
      </div>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
