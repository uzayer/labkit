'use client'
import { ReactSelect } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import type { UnlinkedVenueName } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'
import { useFillForm } from './useFillForm'

const TITLE = 'Is it already on your papers?'

/** Starts a Venue from a name printed on papers that don't point to a Venue yet. */
export function StartVenue() {
  const { post } = useApi()
  const { fill } = useFillForm()
  const openRecord = useOpenRecord()
  const [names, setNames] = useState<UnlinkedVenueName[] | null>(null)
  const [picked, setPicked] = useState<UnlinkedVenueName | null>(null)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  useEffect(() => {
    let current = true
    void post<{ names: UnlinkedVenueName[] }>(
      '/labkit/venues/unlinked-names',
      {},
      'The names could not be loaded. Reload the page, or fill in the form below.',
    ).then(({ data, error }) => {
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

  const start = () => {
    if (!picked) return
    if (picked.venue) {
      return setMessage(
        openRecord('venues', picked.venue.id, `${picked.venue.name} is already a venue.`),
      )
    }
    setMessage({
      text: `${fill({ name: picked.name })} Papers don’t link to it by themselves: choose it as the venue on each one.`,
    })
  }

  const options = (names ?? []).map((name) => ({
    ...name,
    label: `${name.name} (${name.papers} ${name.papers === 1 ? 'paper' : 'papers'})`,
    value: name.name,
  }))

  return (
    <QuickStart
      action="Fill in"
      busy={false}
      busyAction="Fill in"
      disabled={!picked}
      hint="Pick a name printed on papers that don’t point to a venue yet."
      message={message}
      onSubmit={start}
      title={TITLE}
    >
      <ReactSelect
        aria-label={TITLE}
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
