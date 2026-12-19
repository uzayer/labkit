'use client'
import {
  DraggableSortable,
  DraggableSortableItem,
  FieldDescription,
  FieldError,
  FieldLabel,
  ReactSelect,
  useDocumentDrawer,
  useField,
} from '@payloadcms/ui'
import { X } from 'lucide-react'
import type { RelationshipFieldClientProps } from 'payload'
import React, { useMemo, useRef, useState } from 'react'

import { usePeople } from '../usePeople'
import { Face } from './Face'
import { useNameSearch } from './useNameSearch'
import './form.scss'

// Payload reads `label` out for an option, so it says what `hint` shows.
type Option = { face?: string; hint?: string; label: string; name: string; value: string }

const NEW = 'new'

/** A `hasMany` relationship to people, as faces and names. Drag one to change the order. */
export function PickPeopleField({
  field,
  path: pathFromProps,
  readOnly,
  validate,
}: RelationshipFieldClientProps) {
  const { disabled, path, setValue, showError, value } = useField<string[] | null>({
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState(false)
  const [said, setSaid] = useState('')
  const [newName, setNewName] = useState('')
  const add = useRef<HTMLDivElement>(null)
  const { docs, error, ready } = useNameSearch('team', typed, open)
  const [NewPersonDrawer, , { closeDrawer, openDrawer }] = useDocumentDrawer({
    collectionSlug: 'team',
  })
  // The drawer loads its form again whenever this is a new object.
  const initialData = useMemo(() => {
    const words = newName.split(/\s+/)
    return { firstName: words[0], lastName: words.slice(1).join(' ') }
  }, [newName])

  const off = readOnly || disabled
  const ids = value ?? []
  const people = usePeople(
    ids.map((id) => ({ teamMember: id })),
    '',
  )
  const offered = docs.filter(({ id }) => !ids.includes(id))
  const faces = usePeople(
    offered.map(({ id }) => ({ teamMember: id })),
    '',
  )
  const text = typed.trim()
  const options: Option[] = [
    ...offered.map(({ displayInWebsite, id, name, title }, i) => {
      const hint = displayInWebsite ? (title ?? undefined) : 'Co-author'
      return {
        face: faces[i]?.face,
        hint,
        label: [name, hint].filter(Boolean).join(', '),
        name: name ?? '',
        value: id,
      }
    }),
    ...(text && ready && !error
      ? [{ hint: 'Add to People…', label: `${text}, add to People`, name: text, value: NEW }]
      : []),
  ]

  const choose = (option: Option | null) => {
    if (!option) return
    if (option.value === NEW) {
      setNewName(option.name)
      openDrawer()
      return
    }
    setValue([...ids, option.value])
    setSaid(`Added ${option.name}.`)
  }

  const remove = (id: string, name: string) => {
    setValue(ids.filter((one) => one !== id))
    setSaid(`Removed ${name}.`)
    add.current?.querySelector('input')?.focus()
  }

  return (
    <div
      className={`field-type labkit-people${showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
    >
      <FieldLabel as="span" label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <DraggableSortable
          className="labkit-picked"
          ids={ids}
          onDragEnd={({ moveFromIndex, moveToIndex }) => {
            if (moveFromIndex === moveToIndex) return
            const next = [...ids]
            next.splice(moveToIndex, 0, ...next.splice(moveFromIndex, 1))
            setValue(next)
          }}
        >
          {ids.map((id, i) => {
            const name = people[i]?.name || (people[i]?.missing ? 'Their name didn’t load' : '…')
            return (
              <DraggableSortableItem disabled={off} id={id} key={id}>
                {({ attributes, isDragging, listeners, setNodeRef, transform, transition }) => (
                  <span
                    className={`labkit-picked__one${isDragging ? ' labkit-picked__one--dragging' : ''}`}
                    ref={setNodeRef}
                    style={{ transform, transition }}
                  >
                    <button
                      {...(attributes as React.ButtonHTMLAttributes<HTMLButtonElement>)}
                      {...listeners}
                      aria-label={`Move ${name}, number ${i + 1}`}
                      className="labkit-picked__name"
                      disabled={off}
                      type="button"
                    >
                      <Face name={name} src={people[i]?.face} />
                      <span dir="auto">{name}</span>
                    </button>
                    {!off && (
                      <button
                        aria-label={`Remove ${name}`}
                        className="labkit-picked__remove"
                        onClick={() => remove(id, name)}
                        type="button"
                      >
                        <X aria-hidden size={14} />
                      </button>
                    )}
                  </span>
                )}
              </DraggableSortableItem>
            )
          })}
        </DraggableSortable>
        <div ref={add}>
          <ReactSelect
            aria-label={`Add to ${typeof field.label === 'string' ? field.label : field.name}`}
            blurInputOnSelect={false}
            disabled={off}
            filterOption={() => true}
            formatOptionLabel={
              ((option: Option) => (
                <span className="labkit-option">
                  <span className="labkit-picked__option">
                    {option.value !== NEW && <Face name={option.name} src={option.face} />}
                    {option.name}
                  </span>
                  {option.hint && <small>{option.hint}</small>}
                </span>
              )) as never
            }
            isLoading={open && !ready}
            noOptionsMessage={() => (ready ? (error ?? 'Type a name') : 'Searching…')}
            onChange={(picked) => choose(picked as unknown as Option | null)}
            onInputChange={setTyped}
            onMenuClose={() => setOpen(false)}
            onMenuOpen={() => setOpen(true)}
            options={options as never}
            placeholder="Type a name"
            showError={showError}
            value={null as never}
          />
        </div>
      </div>
      <span aria-live="polite" className="labkit-visually-hidden">
        {said}
      </span>
      <FieldDescription description={field.admin?.description} path={path} />
      <NewPersonDrawer
        initialData={initialData}
        onSave={({ doc }) => {
          if (!ids.includes(String(doc.id))) setValue([...ids, String(doc.id)])
          closeDrawer()
        }}
      />
    </div>
  )
}
