'use client'
import { useDebounce } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { useApi } from '../QuickStart'

export type NamedRecord = {
  id: string
  name?: string | null
  shortName?: string | null
  displayInWebsite?: boolean | null
  title?: string | null
}

const SEARCHED: Record<string, string[]> = {
  organizations: ['name', 'shortName', 'alternateNames'],
  venues: ['name', 'shortName', 'alternateNames'],
  team: ['name', 'alternateNames'],
}

/** Records whose name holds every typed word. `ready` is false while an answer is on its way. */
export function useNameSearch(collection: string, typed: string, open: boolean) {
  const { find } = useApi()
  const text = typed.trim()
  const search = useDebounce(text, 200)
  const [found, setFound] = useState<{ docs: NamedRecord[]; error?: string; search: string }>()

  useEffect(() => {
    if (!open) return
    let current = true
    const where = Object.fromEntries(
      (SEARCHED[collection] ?? ['name']).map((field, i) => [
        `where[or][${i}][${field}][like]`,
        search,
      ]),
    )
    void find<NamedRecord>(
      collection,
      {
        limit: '12',
        sort: collection === 'team' ? '-displayInWebsite,name' : 'name',
        'select[name]': 'true',
        ...(collection === 'team'
          ? { 'select[displayInWebsite]': 'true', 'select[title]': 'true' }
          : { 'select[shortName]': 'true' }),
        ...(search && where),
      },
      'The list could not be loaded. Try again.',
    ).then(({ data, error }) => {
      if (current) setFound({ docs: data?.docs ?? [], error, search })
    })
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [collection, open, search])

  // An answer to an earlier search is never offered: a quick Enter would pick the wrong one.
  const ready = found?.search === text
  return { docs: ready ? found.docs : [], error: ready ? found.error : undefined, ready }
}
