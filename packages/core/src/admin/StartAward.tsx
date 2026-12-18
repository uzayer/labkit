'use client'
import React, { useState } from 'react'

import type { Publication } from '../types'
import { QuickStart, type QuickStartMessage, useApi } from './QuickStart'
import { type PickedLink, type PickedRecord, RecordPicker } from './RecordPicker'
import { useFillForm } from './useFillForm'

const TITLE = 'Which paper won?'

/** A paper's authors as an Award's recipients, whose rows have the same fields. */
const recipients = (paper: Publication) =>
  paper.authors.map(({ customAuthor, teamMember }) =>
    teamMember
      ? { teamMember }
      : Object.fromEntries(
          (['name', 'affiliation', 'affiliationLabel', 'orcid', 'dblpPid'] as const).flatMap(
            (key) => (customAuthor?.[key] ? [[`customRecipient.${key}`, customAuthor[key]]] : []),
          ),
        ),
  )

/** Starts an Award from the paper that won it. The paper is where the two are linked. */
export function StartAward() {
  const { find } = useApi()
  const { fill } = useFillForm()
  const [picked, setPicked] = useState<(PickedLink | PickedRecord)[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  const start = async () => {
    const [choice] = picked
    if (!choice || 'url' in choice) return
    setBusy(true)
    setMessage(null)
    const { data, error } = await find<Publication>(
      'publications',
      { 'where[id][equals]': choice.id, limit: '1' },
      'That paper could not be loaded. Try again.',
    )
    setBusy(false)
    const paper = data?.docs[0]
    if (!paper) {
      return setMessage({
        error: true,
        text: error ?? 'That paper is no longer here. Pick another.',
      })
    }
    setMessage({
      text: `${fill({ recipients: recipients(paper) })} To show the award on the paper, add it there once it is saved.`,
    })
  }

  return (
    <QuickStart
      action="Fill in"
      busy={busy}
      busyAction="Filling in…"
      disabled={!picked.length}
      hint="Pick it, and its authors are filled in as the people who won."
      message={message}
      onSubmit={() => void start()}
      title={TITLE}
    >
      <RecordPicker
        collections={['publications']}
        label={TITLE}
        onChange={(next) => {
          setPicked(next)
          setMessage(null)
        }}
        placeholder="Type the paper’s title"
        value={picked}
      />
    </QuickStart>
  )
}
