'use client'
import {
  CalendarIcon,
  FieldDescription,
  FieldError,
  FieldLabel,
  useField,
  useForm,
  useFormFields,
} from '@payloadcms/ui'
import type { DateFieldClientProps } from 'payload'
import React, { useCallback, useId, useRef, useState } from 'react'

import {
  checkDateText,
  coarser,
  type Precision,
  printedDate,
  readDateText,
  storedDate,
  typedDate,
} from '../../fields/dateText'
import './form.scss'

type Props = DateFieldClientProps & {
  /** The other date that shares this record's `datePrecision`: `endDate` for `startDate`. */
  pairedWith?: string
}

/**
 * What was typed in each open form's boxes, by path. A date kept vaguer because of the one
 * beside it becomes exact again once that one is. `getFields` is the same for a form's life.
 */
const typedIn = new WeakMap<object, Map<string, string>>()

/**
 * What a box holds: the words typed, for as long as they still say what is stored, and
 * otherwise the stored date. So a date set from elsewhere (a box at the top, a reset) shows.
 */
const textFor = (value: string, precision: Precision, typed?: string) => {
  if (typed !== undefined) {
    if (!typed.trim()) {
      if (!value) return typed
    } else {
      const read = readDateText(typed)
      const stands =
        read.problem !== undefined
          ? value === typed
          : value === storedDate(read.day, precision) &&
            coarser(precision, read.precision) === precision
      if (stands) return typed
    }
  }
  return value ? typedDate(value, precision) : ''
}

/** One text box for a date and how much of it is known. See `fields/dateText`. */
export function DateTextField({ field, pairedWith, path: pathFromProps, readOnly }: Props) {
  const id = useId()
  const { required } = field
  const validate = useCallback((value: unknown) => checkDateText({ required })(value), [required])
  const { disabled, path, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
    validate,
  })
  const siblings = path.slice(0, path.lastIndexOf('.') + 1)
  const precisionPath = `${siblings}datePrecision`
  const otherPath = pairedWith && `${siblings}${pairedWith}`
  const precision = useFormFields(
    ([fields]) => (fields[precisionPath]?.value as Precision | undefined) ?? 'year',
  )
  const { dispatchFields, getFields, setModified } = useForm()
  const [typed, setTyped] = useState<string>()
  const [left, setLeft] = useState(false)
  const calendar = useRef<HTMLInputElement>(null)
  const off = readOnly || disabled

  const text = textFor(value ?? '', precision, typed)
  const read = text.trim() ? readDateText(text) : undefined
  const problem = (left || showError) && read?.problem
  const isVaguer = read?.precision && read.precision !== precision

  const write = (next: string) => {
    const boxes = typedIn.get(getFields) ?? new Map<string, string>()
    typedIn.set(getFields, boxes.set(path, next))
    setTyped(next)

    const fields = getFields()
    const mine = next.trim() ? readDateText(next) : undefined
    const otherValue = (otherPath && (fields[otherPath]?.value as string)) || ''
    const other =
      otherPath && otherValue
        ? readDateText(textFor(otherValue, precision, boxes.get(otherPath)))
        : undefined
    const known = [mine?.precision, other?.precision].filter((one) => one !== undefined)
    const shared = known.length
      ? known.reduce(coarser)
      : // Back to how the form began, so a box at the top may fill it in again.
        ((fields[precisionPath]?.initialValue as Precision | undefined) ?? precision)

    const set = (at: string, to: unknown) => dispatchFields({ type: 'UPDATE', path: at, value: to })
    set(precisionPath, shared)
    set(path, !mine ? null : mine.day ? storedDate(mine.day, shared) : next)
    if (otherPath && other?.day) set(otherPath, storedDate(other.day, shared))
    setModified(true)
    if (!mine?.problem) setLeft(false)
  }

  return (
    <div
      className={`field-type labkit-date${problem || showError ? ' error' : ''}`}
      id={`field-${path.replace(/\./g, '__')}`}
      style={field.admin?.width ? ({ '--field-width': field.admin.width } as never) : undefined}
    >
      <FieldLabel htmlFor={id} label={field.label} path={path} required={required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError && !problem} />
        <div className="labkit-date__box">
          <input
            aria-describedby={`${id}-says`}
            aria-invalid={Boolean(problem) || showError}
            aria-required={required}
            autoComplete="off"
            className="form-input"
            disabled={off}
            id={id}
            onBlur={() => setLeft(true)}
            onChange={(event) => write(event.target.value)}
            placeholder="2024, March 2024 or 11 March 2024"
            type="text"
            value={text}
          />
          {!off && (
            <>
              <button
                aria-label="Pick a day from a calendar"
                onClick={() => calendar.current?.showPicker()}
                type="button"
              >
                <CalendarIcon />
              </button>
              {/* The browser's own calendar. It deals in days, not moments, so no timezone can move one. */}
              <input
                aria-hidden
                onChange={(event) =>
                  write(event.target.value && typedDate(event.target.value, 'day'))
                }
                ref={calendar}
                tabIndex={-1}
                type="date"
                value={read?.day ?? ''}
              />
            </>
          )}
        </div>
      </div>
      <p aria-live="polite" className="labkit-date__says" id={`${id}-says`}>
        {problem ? (
          <span className="labkit-date__problem">{problem}</span>
        ) : read?.day ? (
          <>
            Prints as {printedDate(storedDate(read.day, precision), precision)}.
            {isVaguer &&
              ` The other date ${precision === 'year' ? 'is only a year' : 'has no day'}, so both are kept that way.`}
          </>
        ) : (
          // Two boxes side by side don't both need telling.
          pairedWith !== 'startDate' && 'As much of it as you know.'
        )}
      </p>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
