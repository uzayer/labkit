'use client'
import React, { useState } from 'react'

import type { Grant, Publication, Team } from '../types'
import { QuickStart, type QuickStartMessage, useApi } from './QuickStart'
import { type PickedLink, type PickedRecord, RecordPicker } from './RecordPicker'
import { useFillForm } from './useFillForm'

const TITLE = 'Which papers or grants came from it?'
const FAILED = 'Those records could not be loaded. Try again.'

type Ref = string | { id: string } | null | undefined
const ids = (refs: Ref[]) => [
  ...new Set(refs.flatMap((ref) => (ref ? [typeof ref === 'string' ? ref : ref.id] : []))),
]

/** Starts a Project from its papers and grants, and from what those already point to. */
export function StartProject() {
  const { find } = useApi()
  const { fill } = useFillForm()
  const [picked, setPicked] = useState<(PickedLink | PickedRecord)[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  /** The records with these IDs, in this order. Throws a sentence to show. */
  const load = async <T extends { id: string }>(
    collection: string,
    wanted: string[],
    query: Record<string, string> = {},
  ): Promise<T[]> => {
    if (!wanted.length) return []
    const { data, error } = await find<T>(
      collection,
      { 'where[id][in]': wanted.join(','), limit: String(wanted.length), ...query },
      FAILED,
    )
    if (error !== undefined) throw new Error(error)
    const found = new Map(data.docs.map((doc) => [doc.id, doc]))
    return wanted.flatMap((id) => found.get(id) ?? [])
  }

  const start = async () => {
    const chosen = (collection: string) =>
      picked.flatMap((choice) =>
        'id' in choice && choice.collection === collection ? [choice.id] : [],
      )
    setBusy(true)
    setMessage(null)
    try {
      const [papers, grants] = await Promise.all([
        load<Publication>('publications', chosen('publications')),
        load<Grant>('grants', chosen('grants')),
      ])
      // Imported co-authors are people here too, hidden. Only the lab's own work on a project.
      const people = await load<Team>(
        'team',
        ids([
          ...grants.flatMap(({ investigators }) => (investigators ?? []).map((i) => i.teamMember)),
          ...papers.flatMap(({ authors }) => authors.map((author) => author.teamMember)),
        ]),
        { 'where[displayInWebsite][equals]': 'true', 'select[name]': 'true' },
      )
      setMessage({
        text: fill({
          publications: ids(papers),
          grants: ids(grants),
          teamMembers: ids(people),
          themes: ids([...papers, ...grants].flatMap(({ themes }) => themes ?? [])),
          awards: ids(papers.flatMap(({ awards }) => awards ?? [])),
        }),
      })
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : FAILED })
    } finally {
      setBusy(false)
    }
  }

  return (
    <QuickStart
      action="Fill in"
      busy={busy}
      busyAction="Filling in…"
      disabled={!picked.length}
      hint="Pick any that are already here. They are added to the project, with the people, themes and awards they name."
      message={message}
      onSubmit={() => void start()}
      title={TITLE}
    >
      <RecordPicker
        collections={['publications', 'grants']}
        isMulti
        label={TITLE}
        onChange={(next) => {
          setPicked(next)
          setMessage(null)
        }}
        placeholder="Type a title"
        value={picked}
      />
    </QuickStart>
  )
}
