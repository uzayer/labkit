'use client'
import { ReactSelect, useConfig, useDebounce, useEntityVisibility } from '@payloadcms/ui'
import type { CollectionSlug } from 'payload'
import React, { useEffect, useState } from 'react'

import { isValidExternalHttpUrl } from '../utilities/validation'
import { useApi } from './QuickStart'

export type PickedRecord = { collection: string; id: string; label: string; value: string }
export type PickedLink = { label: string; url: string; value: string }

type RecordPickerProps = {
  /** Offers a pasted web address as an answer of its own. */
  allowLink?: boolean
  /** Those of a Feature the Lab has switched off are left out. */
  collections: CollectionSlug[]
  isMulti?: boolean
  label: string
  onChange: (picked: (PickedLink | PickedRecord)[]) => void
  placeholder: string
  value: (PickedLink | PickedRecord)[]
}

type Found = { id: string; status?: string; title: string; year?: number | null }

/** Finds records of one or more collections by title. A paper's preprint shares its title. */
export function RecordPicker({
  allowLink,
  collections,
  isMulti,
  label,
  onChange,
  placeholder,
  value,
}: RecordPickerProps) {
  const { getEntityConfig } = useConfig()
  const { isEntityVisible } = useEntityVisibility()
  const { find } = useApi()
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState<{
    error?: string
    groups: { label: string; options: PickedRecord[] }[]
    search: string
  } | null>(null)
  const search = useDebounce(typed.trim(), 250)
  const link = allowLink && isValidExternalHttpUrl(typed.trim()) ? typed.trim() : undefined
  // Results for an earlier search are never offered: a quick Enter would pick the wrong record.
  const searching = !link && found?.search !== typed.trim()
  const slugs = collections
    .filter((collectionSlug) => isEntityVisible({ collectionSlug }))
    .join(',')

  useEffect(() => {
    if (!open || !slugs) return
    let current = true
    void Promise.all(
      slugs
        .split(',')
        .filter(Boolean)
        .map(async (collection) => {
          const { data, error } = await find<Found>(
            collection,
            {
              limit: '20',
              'select[title]': 'true',
              'select[year]': 'true',
              'select[status]': 'true',
              ...(search && { 'where[title][like]': search }),
            },
            'The list could not be loaded. Try again.',
          )
          const { plural } = getEntityConfig({
            collectionSlug: collection as CollectionSlug,
          }).labels
          return {
            error,
            label: String(plural),
            options: (data?.docs ?? []).map(({ id, status, title, year }) => {
              const about = [year, status === 'preprint' && 'preprint'].filter(Boolean).join(', ')
              return {
                collection,
                id,
                label: about ? `${title} (${about})` : title,
                value: `${collection}:${id}`,
              }
            }),
          }
        }),
    ).then((groups) => {
      if (!current) return
      setFound({
        error: groups.find(({ error }) => error)?.error,
        groups: groups.filter(({ options }) => options.length),
        search,
      })
    })
    return () => {
      current = false
    }
    // `find` and `getEntityConfig` are new functions on every render, and do the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [open, search, slugs])

  return (
    <ReactSelect
      aria-label={label}
      // The server has already searched.
      filterOption={() => true}
      isLoading={open && Boolean(slugs) && searching}
      isMulti={isMulti}
      noOptionsMessage={() =>
        !slugs
          ? 'Nothing to search.'
          : searching
            ? 'Searching…'
            : (found?.error ?? 'Nothing here has that title.')
      }
      onChange={(picked) => onChange([picked].flat().filter(Boolean) as typeof value)}
      onInputChange={setTyped}
      onMenuClose={() => setOpen(false)}
      onMenuOpen={() => setOpen(true)}
      options={
        link
          ? [{ label: `Use this link: ${link}`, url: link, value: link }]
          : searching
            ? []
            : (found?.groups ?? [])
      }
      placeholder={placeholder}
      value={isMulti ? value : value[0]}
    />
  )
}
