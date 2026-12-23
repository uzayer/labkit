'use client'
import { useConfig, useDocumentInfo, useEntityVisibility, useForm } from '@payloadcms/ui'
import type { ClientField, FormState } from 'payload'
import { flattenTopLevelFields } from 'payload/shared'
import { useRef } from 'react'

type Row = Record<string, unknown>

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const empty = (value: unknown) =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)

const list = new Intl.ListFormat('en', { type: 'conjunction' })

/** Washes over what was just filled in, so the eye finds it below the box that did it. */
const point = (paths: string[]) =>
  // After React has drawn the new values.
  requestAnimationFrame(() => {
    const [from, to] = ['--color-bg-selected', '--color-bg'].map((token) =>
      getComputedStyle(document.documentElement).getPropertyValue(token),
    )
    for (const path of paths) {
      document
        .getElementById(`field-${path.replace(/\./g, '__')}`)
        ?.closest('.field-type')
        ?.querySelectorAll('.form-input, .rs__control, .labkit-person')
        .forEach((box) =>
          box.animate([{ backgroundColor: from }, { backgroundColor: to }], {
            duration: 1200,
            easing: 'ease-out',
          }),
        )
    }
  })

/**
 * Fills the open form without saving it. A field someone has filled in is left alone; one
 * this box filled, and nobody has changed since, follows the next answer.
 */
export function useFillForm() {
  const { dispatchFields, getFields, setModified } = useForm()
  const { collectionSlug } = useDocumentInfo()
  const { getEntityConfig } = useConfig()
  const { isEntityVisible } = useEntityVisibility()
  const filled = useRef(new Map<string, unknown>())

  const fields = flattenTopLevelFields<ClientField>(
    getEntityConfig({ collectionSlug: collectionSlug! })?.fields,
  )
  /** Undefined for a field this Lab hides, or one that points at a Feature it has off. */
  const visible = (path: string) =>
    fields.find(
      (field) =>
        'name' in field &&
        field.name === path &&
        !('hidden' in field && field.hidden) &&
        !field.admin?.hidden &&
        (field.type !== 'relationship' ||
          [field.relationTo].flat().every((slug) => isEntityVisible({ collectionSlug: slug }))),
    )
  const labelOf = (path: string) => {
    const field = visible(path)
    const label = field && 'label' in field ? field.label : undefined
    return typeof label === 'string' ? label : path
  }

  const rowsMatch = (path: string, rows: Row[], state: FormState) =>
    (state[path]?.rows?.length ?? 0) === rows.length &&
    rows.every((row, i) =>
      Object.entries(row).every(([key, value]) => same(state[`${path}.${i}.${key}`]?.value, value)),
    )

  /** Whether filling `path` would overwrite nothing. `initial` is the field's default value. */
  const isFree = (path: string, initial?: unknown) => {
    if (!visible(path)) return false
    const state = getFields()
    const ours = filled.current.get(path)
    if (visible(path)?.type === 'array') {
      return !state[path]?.rows?.length || (!!ours && rowsMatch(path, ours as Row[], state))
    }
    const value = state[path]?.value
    return empty(value) || same(value, ours) || (initial !== undefined && same(value, initial))
  }

  /**
   * Sets each field that is free, and says so in a sentence. An empty value only clears
   * what this box put there. An array field takes rows, as `{ 'sub.path': value }`.
   * `initial` holds the defaults of fields that only qualify another, so go unmentioned.
   */
  const fill = (values: Record<string, unknown>, initial: Record<string, unknown> = {}) => {
    const done: string[] = []
    const filledIn: string[] = []
    const kept: string[] = []

    for (const [path, value] of Object.entries(values)) {
      if (!visible(path)) continue
      const isArray = visible(path)?.type === 'array'
      if (!isFree(path, initial[path])) {
        if (!empty(value) && (isArray || !same(getFields()[path]?.value, value))) {
          kept.push(labelOf(path))
        }
        continue
      }
      if (empty(value) && !filled.current.has(path)) continue

      if (isArray) {
        for (let i = (getFields()[path]?.rows?.length ?? 0) - 1; i >= 0; i--) {
          dispatchFields({ type: 'REMOVE_ROW', path, rowIndex: i })
        }
        ;((value ?? []) as Row[]).forEach((row, rowIndex) => {
          const subFieldState: FormState = Object.fromEntries(
            Object.entries(row).map(([key, subValue]) => [
              key,
              { initialValue: subValue, valid: true, value: subValue },
            ]),
          )
          dispatchFields({ type: 'ADD_ROW', path, rowIndex, subFieldState })
        })
      } else {
        dispatchFields({ type: 'UPDATE', path, valid: true, value: value ?? null })
      }
      if (empty(value)) filled.current.delete(path)
      else {
        filled.current.set(path, value)
        filledIn.push(path)
        if (!(path in initial)) done.push(labelOf(path))
      }
    }

    if (done.length) setModified(true)
    point(filledIn)
    return [
      done.length
        ? `Filled in ${list.format(new Set(done))}. Check what it says, then save.`
        : !kept.length && 'There was nothing to fill in.',
      kept.length && `Left as you had it: ${list.format(new Set(kept))}.`,
    ]
      .filter(Boolean)
      .join(' ')
  }

  return { fill, isFree }
}
