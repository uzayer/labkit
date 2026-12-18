'use client'
import React, { useState } from 'react'
import { TextFieldClientProps } from 'payload'

import { Button, FieldLabel, TextInput, useDocumentInfo, useField } from '@payloadcms/ui'

import './index.scss'

type SlugComponentProps = {
  fieldToUse: string
} & TextFieldClientProps

/**
 * The server builds the slug when a record is first saved (formatSlugHook), so there is
 * nothing to fill in. It stays out of the way until someone asks to change it.
 */
export const SlugComponent: React.FC<SlugComponentProps> = ({
  field,
  fieldToUse,
  path: pathFromProps,
  readOnly,
}) => {
  const path = pathFromProps || field.name
  const { value, setValue } = useField<string>({ path })
  const { id } = useDocumentInfo()
  const [editing, setEditing] = useState(false)

  return (
    <div className="field-type slug-field-component">
      <div className="slug-field-component__header">
        <FieldLabel htmlFor={`field-${path}`} label={field.label} />
        {!editing && !readOnly && (
          <Button buttonStyle="ghost" margin={false} onClick={() => setEditing(true)}>
            Change
          </Button>
        )}
      </div>
      {editing ? (
        <TextInput onChange={setValue} path={path} value={value ?? ''} />
      ) : (
        value && <p className="slug-field-component__value">{value}</p>
      )}
      {(editing || !value) && (
        <p className="slug-field-component__hint">
          {editing && id && value ? 'Changing this breaks links people already have. ' : ''}
          {editing
            ? `Leave it empty to use the ${fieldToUse}.`
            : id
              ? `None could be made from the ${fieldToUse}. Press Change to write one, like nur-rahman.`
              : `Made from the ${fieldToUse} when you save.`}
        </p>
      )}
    </div>
  )
}
