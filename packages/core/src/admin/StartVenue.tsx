'use client'
import { ReactSelect, useForm } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { messageOf, useSave } from '../dashboard/useSave'
import type { UnlinkedVenueName } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'
import { useFillForm } from './useFillForm'

const TITLE = 'Is it already on your papers?'

const count = (papers: number) => `${papers} ${papers === 1 ? 'paper' : 'papers'}`

/**
 * Starts a Venue from a name printed on papers that don't point to a Venue yet. Saving it
 * links those papers (linkPrintedPapers). A name that is already a Venue links them at once.
 */
export function StartVenue() {
  const { post } = useApi()
  const save = useSave()
  const { fill } = useFillForm()
  const { dispatchFields } = useForm()
  const openRecord = useOpenRecord()
  const [names, setNames] = useState<UnlinkedVenueName[] | null>(null)
  const [picked, setPicked] = useState<UnlinkedVenueName | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  const load = () =>
    post<{ names: UnlinkedVenueName[] }>(
      '/labkit/venues/unlinked-names',
      {},
      'The names could not be loaded. Reload the page, or fill in the form below.',
    )

  useEffect(() => {
    let current = true
    void load().then(({ data, error }) => {
      if (!current) return
      setNames(data?.names ?? [])
      if (error) setMessage({ error: true, text: error })
    })
    return () => {
      current = false
    }
    // Once, on opening. `post` is a new function on every render.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [])

  const linkTo = async (venue: NonNullable<UnlinkedVenueName['venue']>, name: string) => {
    setBusy(true)
    setMessage(null)
    try {
      await save('PATCH', `/venues/${venue.id}`, { printedAs: name })
      const { data, error } = await load()
      if (error) throw new Error(error)
      const left = data!.names.find((other) => other.name === name)?.papers ?? 0
      setNames(data!.names)
      setPicked(null)
      setMessage(
        left
          ? { error: true, text: `${count(left)} could not be linked. Choose the venue there.` }
          : openRecord('venues', venue.id, `Linked to ${venue.name}.`),
      )
    } catch (error) {
      setMessage({ error: true, text: messageOf(error) })
    }
    setBusy(false)
  }

  const start = () => {
    if (!picked) return
    const { name, papers, venue } = picked
    if (venue) return void linkTo(venue, name)
    const filledIn = fill({ name })
    dispatchFields({ type: 'UPDATE', path: 'printedAs', valid: true, value: name })
    setMessage({ text: `${filledIn} Saving the venue links ${count(papers)} to it.` })
  }

  const options = (names ?? []).map((name) => ({
    ...name,
    label: `${name.name} (${count(name.papers)})`,
    value: name.name,
  }))

  return (
    <QuickStart
      action={picked?.venue ? `Link ${count(picked.papers)}` : 'Fill in'}
      busy={busy}
      busyAction="Linking…"
      disabled={!picked}
      hint={
        picked?.venue
          ? `${picked.venue.name} is already a venue. These papers just don’t point to it.`
          : 'Pick a name printed on papers that don’t point to a venue yet.'
      }
      message={message}
      onSubmit={start}
      title={TITLE}
    >
      <ReactSelect
        aria-label={TITLE}
        disabled={busy}
        isLoading={!names}
        noOptionsMessage={({ inputValue }) =>
          !names
            ? 'Loading…'
            : inputValue
              ? 'No paper has that name.'
              : 'Every paper with a venue name already points to a venue.'
        }
        onChange={(option) => {
          setPicked((option as unknown as UnlinkedVenueName | null) ?? null)
          setMessage(null)
        }}
        options={options}
        placeholder="Choose a name"
        value={options.find(({ name }) => name === picked?.name)}
      />
    </QuickStart>
  )
}
