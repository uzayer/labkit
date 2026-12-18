'use client'
import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { TextareaFieldClientProps, TextFieldClientProps } from 'payload'
import React from 'react'

import './form.scss'

/** A title that wraps instead of running out of its box. Still one line of text: Enter saves. */
export function TitleField({
  field,
  path: pathFromProps,
  readOnly,
  validate,
}: TextareaFieldClientProps | TextFieldClientProps) {
  const { disabled, path, setValue, showError, value } = useField<string>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const id = `field-${path.replace(/\./g, '__')}`
  const { className, description, placeholder, width } = field.admin ?? {}

  return (
    <div
      className={['field-type textarea labkit-title', className, showError && 'error']
        .filter(Boolean)
        .join(' ')}
      style={width ? ({ '--field-width': width } as never) : undefined}
    >
      <FieldLabel
        htmlFor={id}
        label={field.label}
        localized={field.localized}
        path={path}
        required={field.required}
      />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <textarea
          aria-invalid={showError}
          aria-required={field.required}
          className="form-input"
          dir="auto"
          disabled={readOnly || disabled}
          id={id}
          name={path}
          onChange={(event) => setValue(event.target.value.replace(/\s*\n\s*/g, ' '))}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }}
          placeholder={typeof placeholder === 'string' ? placeholder : undefined}
          rows={1}
          value={value ?? ''}
        />
      </div>
      <FieldDescription description={description} path={path} />
    </div>
  )
}
