'use client'
import { useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

type Person = { id: string; name?: string | null }
export type PersonRowData = Record<string, unknown> & { teamMember?: string | Person | null }

// One list can name hundreds of people, so IDs asked for together go out as one request.
const names = new Map<string, Promise<string>>()
let queue: { id: string; resolve: (name: string) => void }[] = []

async function flush(api: string) {
  const batch = queue
  queue = []
  const ids = [...new Set(batch.map(({ id }) => id))]
  const query = new URLSearchParams({
    depth: '0',
    limit: String(ids.length),
    'select[name]': 'true',
    'where[id][in]': ids.join(','),
  })
  const found = new Map<string, string>()
  try {
    const response = await fetch(`${api}/team?${query}`, { credentials: 'include' })
    const { docs } = (await response.json()) as { docs: Person[] }
    for (const { id, name } of docs) if (name) found.set(id, name)
  } catch {
    // Offline or signed out: rows fall back to their number, and are asked for again.
  }
  for (const { id, resolve } of batch) {
    if (!found.has(id)) names.delete(id)
    resolve(found.get(id) ?? '')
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

/** Names for rows that each hold a Team Member or a typed name. Empty until known. */
export function usePeople(rows: PersonRowData[], custom: string): string[] {
  const { config } = useConfig()
  const api = `${config.serverURL}${config.routes.api}`
  const people = rows.map((row) => {
    const member = row?.teamMember
    if (member && typeof member === 'object') return { name: member.name ?? '' }
    if (member) return { id: member }
    return { name: (row?.[custom] as { name?: string } | undefined)?.name ?? '' }
  })
  const ids = people.flatMap(({ id }) => id ?? []).join(',')
  const [known, setKnown] = useState<Record<string, string>>({})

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

  return people.map(({ id, name }) => (id ? (known[id] ?? '') : (name ?? '')))
}
