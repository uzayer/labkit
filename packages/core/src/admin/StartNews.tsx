'use client'
import React, { useState } from 'react'

import type { Award, Publication } from '../types'
import { QuickStart, type QuickStartMessage, useApi } from './QuickStart'
import { type PickedLink, type PickedRecord, RecordPicker } from './RecordPicker'
import { useFillForm } from './useFillForm'

const TITLE = 'What’s it about?'

type Precision = 'day' | 'month' | 'year'
type Facts = { date?: string; precision?: Precision; title?: string; url?: string | null }

// Noon, as the date picker stores it, so it is the same day in nearly every timezone.
const noon = (day: string) => `${day}T12:00:00.000Z`

/**
 * A source that gives only a month or a year is stored as its first day, so a first day is
 * taken to mean no more than that.
 */
export const dated = (iso: string): Pick<Facts, 'date' | 'precision'> => {
  const day = iso.slice(0, 10)
  return {
    date: noon(day),
    precision: day.endsWith('-01-01') ? 'year' : day.endsWith('-01') ? 'month' : 'day',
  }
}
const inYear = (year: number): Pick<Facts, 'date' | 'precision'> => ({
  date: noon(`${year}-01-01`),
  precision: 'year',
})

const STATUS: Record<NonNullable<Publication['status']>, string> = {
  published: 'Published',
  'accepted-in-press': 'Accepted',
  submitted: 'Submitted',
  preprint: 'Preprint',
}

const fromPublication = (paper: Publication): Facts => {
  // A paper's own date is when it came out, not when it was accepted or sent off.
  const isOut = paper.status === 'published' || paper.status === 'preprint'
  return {
    title: `${STATUS[paper.status]}: ${paper.title}`,
    url: paper.doi ? `https://doi.org/${paper.doi}` : paper.externalUrl,
    ...(isOut
      ? paper.publicationDate
        ? dated(paper.publicationDate)
        : inYear(paper.year)
      : paper.status === 'accepted-in-press' && paper.acceptanceDate
        ? dated(paper.acceptanceDate)
        : {}),
  }
}

const fromAward = (award: Award): Facts => ({
  title: award.title,
  url: award.url,
  ...inYear(award.year),
})

/** Starts a News Item from a paper or an award, or from a link to what was announced. */
export function StartNews() {
  const { find } = useApi()
  const { fill, isFree } = useFillForm()
  const [picked, setPicked] = useState<(PickedLink | PickedRecord)[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  const start = async () => {
    const [choice] = picked
    if (!choice) return
    if ('url' in choice) return setMessage({ text: fill({ url: choice.url }) })

    setBusy(true)
    setMessage(null)
    const { data, error } = await find<Award | Publication>(
      choice.collection,
      { 'where[id][equals]': choice.id, limit: '1' },
      'That record could not be loaded. Try again.',
    )
    setBusy(false)
    const record = data?.docs[0]
    if (!record) {
      return setMessage({
        error: true,
        text: error ?? 'That record is no longer here. Pick another.',
      })
    }
    const facts =
      choice.collection === 'awards'
        ? fromAward(record as Award)
        : fromPublication(record as Publication)
    // The date and how exact it is are one fact: filling half of it would say something untrue.
    const datable = isFree('date') && isFree('datePrecision', 'day')
    setMessage({
      text: fill(
        {
          title: facts.title,
          url: facts.url,
          ...(datable && { date: facts.date, datePrecision: facts.precision }),
        },
        { datePrecision: 'day' },
      ),
    })
  }

  return (
    <QuickStart
      action="Fill in"
      busy={busy}
      busyAction="Filling in…"
      disabled={!picked.length}
      hint="Pick a paper or award that is already here, or paste a link. The title, date and link are filled in for you."
      message={message}
      onSubmit={() => void start()}
      title={TITLE}
    >
      <RecordPicker
        allowLink
        collections={['publications', 'awards']}
        label={TITLE}
        onChange={(next) => {
          setPicked(next)
          setMessage(null)
        }}
        placeholder="Type a title, or paste a link"
        value={picked}
      />
    </QuickStart>
  )
}
