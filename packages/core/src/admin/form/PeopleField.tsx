'use client'
import {
  ArrayField,
  DraggableSortable,
  DraggableSortableItem,
  FieldDescription,
  FieldError,
  FieldLabel,
  ReactSelect,
  useAllFormFields,
  useField,
  useForm,
} from '@payloadcms/ui'
import { X } from 'lucide-react'
import type { ArrayFieldClientProps, FormState } from 'payload'
import React, { useRef, useState } from 'react'

import { useApi } from '../QuickStart'
import { type PersonRowData, usePeople } from '../usePeople'
import { Face } from './Face'
import { splitNames } from './people'
import { type NamedRecord, useNameSearch } from './useNameSearch'
import './form.scss'

type Props = ArrayFieldClientProps & {
  /** The group that holds someone from outside the Lab: `customAuthor`. */
  custom: string
  /** A select in each row to offer beside the name, as [value, label]. */
  roles?: [string, string][]
  /** What Payload's own rows still hold: "Corresponding author, affiliation". */
  more: string
  placeholder?: string
}

// Payload reads `label` out for an option, so it says what `hint` shows.
type Option = { hint?: string; id?: string; label: string; name: string; value: string }

/**
 * The people on a record as one line each, added by typing. Pasting an author line adds all
 * of them. Payload's rows are one click away, for what an editor rarely needs.
 */
export function PeopleField(props: Props) {
  const { custom, field, more, path: pathFromProps, placeholder, readOnly, roles, validate } = props
  const {
    disabled,
    path,
    rows = [],
    showError,
  } = useField<number>({
    hasRows: true,
    potentiallyStalePath: pathFromProps,
    validate: validate as never,
  })
  const { dispatchFields, getFields, setModified } = useForm()
  const [fields] = useAllFormFields()
  const { find } = useApi()
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState(false)
  const [said, setSaid] = useState('')
  const [problem, setProblem] = useState('')
  const [checking, setChecking] = useState(false)
  const add = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const several = splitNames(typed)
  // "Ahmed, Nova" is looked up as "Nova Ahmed".
  const text = several[0] ?? ''
  const { docs, error, ready } = useNameSearch('team', text, open)
  const off = readOnly || disabled

  const data = rows.map((_, i): PersonRowData => {
    const at = (key: string) => fields[`${path}.${i}.${key}`]?.value
    return { teamMember: at('teamMember') as string, [custom]: { name: at(`${custom}.name`) } }
  })
  const people = usePeople(data, custom)
  const chosen = new Set(data.map(({ teamMember }) => teamMember))

  const addPeople = (added: { id?: string; name: string }[]) => {
    for (const { id, name } of added) {
      const value = id ? { teamMember: id } : { [`${custom}.name`]: name }
      const subFieldState: FormState = Object.fromEntries(
        Object.entries(value).map(([key, one]) => [
          key,
          { initialValue: one, valid: true, value: one },
        ]),
      )
      if (roles) {
        const role = rows.length || added[0]?.name !== name ? roles[1]?.[0] : roles[0]?.[0]
        subFieldState.role = { initialValue: role, valid: true, value: role }
      }
      const rowIndex = getFields()[path]?.rows?.length ?? 0
      dispatchFields({ type: 'ADD_ROW', path, rowIndex, subFieldState })
    }
    setModified(true)
    setSaid(added.length > 1 ? `Added ${added.length} people.` : `Added ${added[0]?.name}.`)
  }

  /**
   * Several names at once, linked by the Safe Match rule imports follow (ingestion/people.ts):
   * an exact name or listed spelling that only one person has. Anyone else stays a name.
   */
  const addNames = async (names: string[]) => {
    setChecking(true)
    const { data: found } = await find<NamedRecord & { alternateNames?: string[] | null }>(
      'team',
      { limit: '0', 'select[name]': 'true', 'select[alternateNames]': 'true' },
      'failed',
    )
    setChecking(false)
    if (!found) {
      return setProblem(
        'Nobody was added, because the names could not be checked against People. Paste them again.',
      )
    }
    const key = (name?: string | null) => name?.trim().toLowerCase()
    const here = new Set(chosen)
    const shared: string[] = []
    const added = names.flatMap((name) => {
      const same = found.docs.filter((person) =>
        [person.name, ...(person.alternateNames ?? [])].some((one) => key(one) === key(name)),
      )
      if (same.length !== 1) {
        if (same.length) shared.push(name)
        return [{ name }]
      }
      const [{ id, name: known }] = same
      if (here.has(id)) return []
      here.add(id)
      return [{ id, name: known ?? name }]
    })
    if (added.length) addPeople(added)
    const already = names.length - added.length
    setProblem(
      [
        already && `${already} of them ${already === 1 ? 'was' : 'were'} on the list already.`,
        shared.length &&
          `More than one person is called ${shared.join(' or ')}, so nobody was linked. To link one, remove the name and choose the person from the list.`,
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  const remove = (rowIndex: number) => {
    dispatchFields({ type: 'REMOVE_ROW', path, rowIndex })
    setModified(true)
    setSaid(`Removed ${people[rowIndex]?.name || `number ${rowIndex + 1}`}.`)
    // Where the next one to remove is, so a long list doesn't jump to its end.
    const buttons = list.current?.querySelectorAll<HTMLElement>('.labkit-person__remove')
    const next = buttons?.[rowIndex + 1] ?? buttons?.[rowIndex - 1]
    ;(next ?? add.current?.querySelector('input'))?.focus()
  }

  const options: Option[] =
    several.length > 1
      ? [
          {
            name: several.join(', '),
            label: `Add all ${several.length}: ${several.join(', ')}`,
            hint: `Add all ${several.length}`,
            value: 'several',
          },
        ]
      : [
          ...docs
            .filter(({ id }) => !chosen.has(id))
            .map(({ displayInWebsite, id, name, title }) => ({
              id,
              name: name ?? '',
              label: `${name}, ${displayInWebsite ? title : 'co-author'}`,
              hint: displayInWebsite ? (title ?? undefined) : 'Co-author',
              value: id,
            })),
          ...(text && ready && !error
            ? [
                {
                  name: text,
                  label: `${text}, someone outside the lab`,
                  hint: 'Someone outside the lab',
                  value: `name:${text}`,
                },
              ]
            : []),
        ]

  return (
    <div
      className={`field-type labkit-people${showError ? ' error' : ''}`}
      // Payload's rows have this id themselves.
      id={details ? undefined : `field-${path.replace(/\./g, '__')}`}
    >
      <div className="labkit-people__head">
        <FieldLabel as="span" label={field.label} path={path} required={field.required} />
        {rows.length > 0 && (
          <button
            aria-expanded={details}
            className="labkit-link"
            onClick={() => setDetails(!details)}
            type="button"
          >
            {details ? 'Back to the list' : more}
          </button>
        )}
      </div>
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        {details ? (
          <ArrayField {...props} field={{ ...field, label: false as never }} />
        ) : (
          <>
            <div ref={list}>
              <DraggableSortable
                announceRows
                className="labkit-people__list"
                ids={rows.map(({ id }) => id)}
                onDragEnd={({ moveFromIndex, moveToIndex }) => {
                  if (moveFromIndex === moveToIndex) return
                  dispatchFields({ type: 'MOVE_ROW', moveFromIndex, moveToIndex, path })
                  setModified(true)
                }}
              >
                {rows.map(({ id }, i) => {
                  const linked = Boolean(data[i]?.teamMember)
                  const name =
                    people[i]?.name ||
                    (!linked
                      ? 'No one chosen yet'
                      : people[i]?.missing
                        ? 'Their name didn’t load'
                        : '…')
                  const role = fields[`${path}.${i}.role`]?.value as string | undefined
                  return (
                    <DraggableSortableItem disabled={off} id={id} key={id}>
                      {({
                        attributes,
                        isDragging,
                        listeners,
                        setNodeRef,
                        transform,
                        transition,
                      }) => (
                        <div
                          className={`labkit-person${isDragging ? ' labkit-person--dragging' : ''}`}
                          ref={setNodeRef}
                          style={{ transform, transition }}
                        >
                          <button
                            {...(attributes as React.ButtonHTMLAttributes<HTMLButtonElement>)}
                            {...listeners}
                            aria-label={`Move ${name}, number ${i + 1}`}
                            className="labkit-person__grip"
                            data-sortable-id={id}
                            disabled={off}
                            type="button"
                          >
                            {i + 1}
                          </button>
                          <Face name={name} src={people[i]?.face} />
                          <span className="labkit-person__name" dir="auto" title={name}>
                            {name}
                          </span>
                          {!linked && people[i]?.name && <small>Outside the lab</small>}
                          {roles && (
                            <select
                              aria-label={`What ${name} is on it`}
                              disabled={off}
                              onChange={(event) => {
                                dispatchFields({
                                  type: 'UPDATE',
                                  path: `${path}.${i}.role`,
                                  valid: true,
                                  value: event.target.value,
                                })
                                setModified(true)
                              }}
                              value={role ?? ''}
                            >
                              {!role && <option value="">Role</option>}
                              {roles.map(([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            aria-label={`Remove ${name}`}
                            className="labkit-person__remove"
                            disabled={off}
                            onClick={() => remove(i)}
                            type="button"
                          >
                            <X aria-hidden size={14} />
                          </button>
                        </div>
                      )}
                    </DraggableSortableItem>
                  )
                })}
              </DraggableSortable>
            </div>
            <div
              onKeyDown={(event) => {
                // With nothing to pick yet, Enter would save the record.
                if (event.key === 'Enter') event.preventDefault()
              }}
              onPasteCapture={(event) => {
                // The box is one line, and would run names on separate lines together.
                const pasted = event.clipboardData.getData('text')
                if (!/\n/.test(pasted.trim())) return
                event.preventDefault()
                document.execCommand('insertText', false, splitNames(pasted).join('; '))
              }}
              ref={add}
            >
              <ReactSelect
                aria-label={`Add to ${typeof field.label === 'string' ? field.label : field.name}`}
                blurInputOnSelect={false}
                disabled={off || checking}
                filterOption={() => true}
                formatOptionLabel={
                  ((option: Option) => (
                    <span className="labkit-option">
                      <span>{option.name}</span>
                      {option.hint && <small>{option.hint}</small>}
                    </span>
                  )) as never
                }
                isLoading={checking || (open && !ready && several.length < 2)}
                noOptionsMessage={() => (ready ? (error ?? 'Type a name') : 'Searching…')}
                onChange={(picked) => {
                  const option = picked as unknown as Option | null
                  if (!option) return
                  if (option.value === 'several') void addNames(several)
                  else addPeople([{ id: option.id, name: option.name }])
                }}
                onInputChange={(value) => {
                  setTyped(value)
                  if (value) setProblem('')
                }}
                onMenuClose={() => setOpen(false)}
                onMenuOpen={() => setOpen(true)}
                options={options as never}
                placeholder={placeholder ?? 'Type a name, or paste a list'}
                showError={showError}
                value={null as never}
              />
            </div>
            <p aria-live="polite" className="labkit-note labkit-people__note">
              {problem}
            </p>
          </>
        )}
      </div>
      <span aria-live="polite" className="labkit-visually-hidden">
        {said}
      </span>
      {/* Payload's rows print their own. */}
      {!details && <FieldDescription description={field.admin?.description} path={path} />}
    </div>
  )
}
