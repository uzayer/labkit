'use client'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  ReactSelect,
  useDocumentDrawer,
  useField,
  useFormFields,
} from '@payloadcms/ui'
import type { RelationshipFieldClientProps } from 'payload'
import React, { useEffect, useMemo, useState } from 'react'

import { useApi } from '../QuickStart'
import { type NamedRecord, useNameSearch } from './useNameSearch'
import './form.scss'

type Props = RelationshipFieldClientProps & {
  /** The text field that holds a name with no record, beside this one: `funderLabel`. */
  nameField: string
  placeholder?: string
  /** What a record of this collection is called, for "Add it to …". */
  plural: string
}

// Payload reads `label` out for an option, so it says what `hint` shows.
type Option = {
  hint?: string
  id?: string
  label: string
  make?: boolean
  name: string
  value: string
}

/**
 * One box for what the schema keeps as two fields: a record, or just its name. Pick one that
 * is here, or type a name and press Enter. The name's own field is drawn by `NoField`.
 */
export function NameOrRecordField({
  field,
  nameField,
  path: pathFromProps,
  placeholder = 'Type a name',
  plural,
  readOnly,
  validate,
}: Props) {
  const collection = String(field.relationTo)
  const { disabled, path, setValue, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const namePath = `${path.slice(0, path.lastIndexOf('.') + 1)}${nameField}`
  const typedName = useFormFields(([fields]) => fields[namePath]?.value as string | undefined)
  const { setValue: setTypedName } = useField<string | null>({ path: namePath })

  const { find } = useApi()
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState(false)
  const [known, setKnown] = useState<NamedRecord>()
  const [missing, setMissing] = useState<string>()
  const { docs, error, ready } = useNameSearch(collection, typed, open)
  const [NewRecordDrawer, , { closeDrawer, openDrawer }] = useDocumentDrawer({
    collectionSlug: collection,
  })
  const [newName, setNewName] = useState('')
  // The drawer loads its form again whenever this is a new object.
  const initialData = useMemo(() => ({ name: newName }), [newName])

  // A record chosen earlier, or by a box at the top, arrives as an ID alone.
  useEffect(() => {
    if (!value || known?.id === value) return
    let current = true
    void find<NamedRecord>(
      collection,
      {
        'where[id][equals]': value,
        limit: '1',
        'select[name]': 'true',
        'select[shortName]': 'true',
      },
      'failed',
    ).then(({ data }) => {
      if (!current) return
      if (data?.docs[0]) setKnown(data.docs[0])
      else setMissing(value)
    })
    return () => {
      current = false
    }
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [collection, known?.id, value])

  const text = typed.trim()
  const exact = docs.some(({ name }) => name?.toLowerCase() === text.toLowerCase())
  const options: Option[] = [
    ...docs.map(({ id, name, shortName }) => ({
      id,
      name: name ?? '',
      label: name ?? '',
      hint: shortName && shortName !== name ? shortName : undefined,
      value: id,
    })),
    ...(text && ready && !error && !exact
      ? [
          {
            name: text,
            label: `${text}, use just the name`,
            hint: 'Use just the name',
            value: `name:${text}`,
          },
          {
            name: text,
            label: `${text}, add to ${plural}`,
            hint: `Add to ${plural}…`,
            make: true,
            value: `new:${text}`,
          },
        ]
      : []),
  ]

  const record = value && known?.id === value ? known : undefined
  const recordName = record?.name ?? (missing === value ? typedName || 'The name didn’t load' : '…')
  const shown: Option | undefined = value
    ? { id: value, label: recordName, name: recordName, value }
    : typedName
      ? { label: typedName, name: typedName, value: `name:${typedName}` }
      : undefined
  // The site may print the name that was kept beside a record instead of the record's own.
  const printsAs =
    record && typedName && ![record.name, record.shortName].includes(typedName) ? typedName : ''

  const choose = (option?: Option | null) => {
    if (option?.make) {
      setNewName(option.name)
      openDrawer()
      return
    }
    if (option?.id) setKnown(docs.find(({ id }) => id === option.id))
    setValue(option?.id ?? null)
    setTypedName(option && !option.id ? option.name : null)
  }

  return (
    <div
      className={`field-type labkit-name-or-record${showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
      style={field.admin?.width ? ({ '--field-width': field.admin.width } as never) : undefined}
    >
      <FieldLabel as="span" label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <ReactSelect
          aria-label={typeof field.label === 'string' ? field.label : field.name}
          disabled={readOnly || disabled}
          filterOption={() => true}
          formatOptionLabel={
            ((option: Option, { context }: { context: string }) => (
              <span className="labkit-option">
                <span>{option.name}</span>
                {context === 'menu' && option.hint && <small>{option.hint}</small>}
              </span>
            )) as never
          }
          isClearable
          isLoading={open && !ready}
          noOptionsMessage={() => (ready ? (error ?? 'Type a name') : 'Searching…')}
          onChange={(option) => choose(option as unknown as Option | null)}
          onInputChange={setTyped}
          onMenuClose={() => setOpen(false)}
          onMenuOpen={() => setOpen(true)}
          options={options as never}
          placeholder={placeholder}
          showError={showError}
          value={shown as never}
        />
      </div>
      {printsAs && (
        <p className="labkit-note">
          Printed as “{printsAs}”.{' '}
          <button onClick={() => setTypedName(null)} type="button">
            Use the full name
          </button>
        </p>
      )}
      <FieldDescription description={field.admin?.description} path={path} />
      <NewRecordDrawer
        initialData={initialData}
        onSave={({ doc }) => {
          setKnown(doc as unknown as NamedRecord)
          setValue(doc.id)
          setTypedName(null)
          closeDrawer()
        }}
      />
    </div>
  )
}

/** For a field another one draws. It stays in the form, so it saves and an import can fill it. */
export const NoField = () => null
