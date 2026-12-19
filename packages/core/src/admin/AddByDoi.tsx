'use client'
import { Button, TextInput, toast } from '@payloadcms/ui'
import React, { useState } from 'react'

import type { PaperCandidate } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'

const TITLE = 'Have a DOI?'

/** A DOI or a link, even a mistyped one. Anything else is searched for as a title. */
const isDoiLike = (text: string) => /\b10\.\d{4}|^(https?:|www\.|doi\b)/i.test(text)

/**
 * Pastes a DOI, gets a filled-in Publication to check. Without one, finds it by title: the
 * editor picks the paper, and its DOI goes the same way.
 */
export function AddByDoi() {
  const { post } = useApi()
  const openRecord = useOpenRecord()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)
  const [papers, setPapers] = useState<PaperCandidate[]>([])
  const byTitle = Boolean(text.trim()) && !isDoiLike(text.trim())

  const search = async () => {
    setBusy(true)
    setMessage(null)
    setPapers([])
    const { data, error } = await post<{ papers: PaperCandidate[] }>(
      '/labkit/publications/search',
      { title: text },
      'The search didn’t work. Try again, or fill in the form below.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    setPapers(data.papers)
    setMessage(
      data.papers.length
        ? { text: 'Is it one of these? If not, fill in the form below.' }
        : {
            error: true,
            text: 'No paper with a DOI was found for that title. Check the spelling, or fill in the form below.',
          },
    )
  }

  const add = async (doi: string) => {
    setBusy(true)
    setMessage(null)
    const { data, error } = await post<{ id: string; status: 'created' | 'exists' }>(
      '/labkit/publications/from-doi',
      { doi },
      'The paper’s details could not be fetched. Try again.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    const added =
      data.status === 'exists'
        ? 'This paper is already here.'
        : 'Filled in. Check it, then tick “On the site” and save.'
    const opened = openRecord('publications', data.id, added)
    // Said on the page it leaves for, unless it stays here.
    if (opened.link) setMessage(opened)
    else toast.success(added)
  }

  return (
    <QuickStart
      action={byTitle ? 'Search' : 'Fill in'}
      busy={busy}
      busyAction="Looking it up…"
      disabled={!text.trim()}
      hint="Paste it, or type the paper’s title to search for it. The title, authors, venue and abstract are filled in for you, and the paper stays hidden until you have checked it."
      message={message}
      onSubmit={() => void (byTitle ? search() : add(text))}
      results={
        papers.length > 0 && (
          <ul className="labkit-quick-start__papers">
            {papers.map(({ doi, title, venue, year }) => (
              <li key={doi}>
                <span>
                  {title}
                  <small>{[year, venue].filter(Boolean).join(' · ')}</small>
                </span>
                <Button
                  aria-label={`Use ${title}`}
                  buttonStyle="secondary"
                  disabled={busy}
                  margin={false}
                  onClick={() => void add(doi)}
                  size="large"
                >
                  Use this
                </Button>
              </li>
            ))}
          </ul>
        )
      }
      title={TITLE}
    >
      <TextInput
        htmlAttributes={{ 'aria-label': TITLE }}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          setText(event.target.value)
          setPapers([])
          setMessage(null)
        }}
        path="labkit-doi"
        placeholder="10.1145/3313831.3376778"
        value={text}
      />
    </QuickStart>
  )
}
