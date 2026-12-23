'use client'
import { useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

type Media = { thumbnailURL?: string | null; url?: string | null }
type Person = { id: string; name?: string | null; photo?: Media | string | null }
/** `missing` when the name was asked for and didn't come. */
export type KnownPerson = { face?: string; missing?: boolean; name: string }
export type PersonRowData = Record<string, unknown> & { teamMember?: string | Person | null }

// One list can name hundreds of people, so IDs asked for together go out as one request.
const names = new Map<string, Promise<KnownPerson>>()
let queue: { id: string; resolve: (person: KnownPerson) => void }[] = []

async function flush(api: string) {
  const batch = queue
  queue = []
  const ids = [...new Set(batch.map(({ id }) => id))]
  const query = new URLSearchParams({
    depth: '1',
    limit: String(ids.length),
    'select[name]': 'true',
    'select[photo]': 'true',
    'where[id][in]': ids.join(','),
  })
  const found = new Map<string, KnownPerson>()
  try {
    const response = await fetch(`${api}/team?${query}`, { credentials: 'include' })
    if (!response.ok) return
    const payload = (await response.json()) as { docs?: Person[] }
    const docs = Array.isArray(payload.docs) ? payload.docs : []
    for (const { id, name, photo } of docs) {
      const media = photo && typeof photo === 'object' ? photo : undefined
      if (name) found.set(id, { name, face: media?.thumbnailURL ?? media?.url ?? undefined })
    }
  } catch {
    // Offline or signed out: rows fall back to their number, and are asked for again.
  }
  for (const { id, resolve } of batch) {
    if (!found.has(id)) names.delete(id)
    resolve(found.get(id) ?? { missing: true, name: '' })
  }
}

const nameOf = (id: string, api: string) => {
  let name = names.get(id)
  if (!name) {
    name = new Promise((resolve) => {
      if (queue.length === 0) setTimeout(() => void flush(api), 20)
      queue.push({ id, resolve })
    })
    names.set(id, name)
  }
  return name
}

/** The people in rows that each hold a Team Member or a typed name. Nameless until known. */
export function usePeople(rows: PersonRowData[], custom: string): KnownPerson[] {
  const { config } = useConfig()
  const api = `${config.serverURL}${config.routes.api}`
  const people = rows.map((row) => {
    const member = row?.teamMember
    if (member && typeof member === 'object') return { name: member.name ?? '' }
    if (member) return { id: member }
    return { name: (row?.[custom] as { name?: string } | undefined)?.name ?? '' }
  })
  const ids = people.flatMap(({ id }) => id ?? []).join(',')
  const [known, setKnown] = useState<Record<string, KnownPerson>>({})

  useEffect(() => {
    if (!ids) return
    let current = true
    const wanted = ids.split(',')
    void Promise.all(wanted.map((id) => nameOf(id, api))).then((found) => {
      if (current) setKnown(Object.fromEntries(wanted.map((id, i) => [id, found[i]])))
    })
    return () => {
      current = false
    }
  }, [api, ids])

  return people.map(({ id, name }): KnownPerson => (id && known[id]) || { name: name ?? '' })
}
