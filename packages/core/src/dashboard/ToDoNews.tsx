'use client'
import { Button, toast } from '@payloadcms/ui'
import { ArrowRight } from 'lucide-react'
import React, { useState } from 'react'

import { dated } from '../admin/StartNews'
import type { Announceable, ToDoData } from './todoData'
import { messageOf, useSave } from './useSave'

const SHOWN = 3
/** A Lab quiet for years doesn't need a row for every month of it. */
const MAX_EMPTY_MONTHS = 12

const TYPES = [
  { label: 'Academic', value: 'academic' },
  { label: 'Event', value: 'event' },
  { label: 'Community', value: 'community' },
]

const monthName = (months: number) => {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months)).toLocaleDateString(
    'en',
    { month: 'short', timeZone: 'UTC' },
  )
}
const longMonth = (date: string) =>
  new Date(date).toLocaleDateString('en', { month: 'long', timeZone: 'UTC', year: 'numeric' })

/** The months since the last News Item, with the papers that came out in them. */
export function ToDoNews({ news }: { news: NonNullable<ToDoData['news']> }) {
  const save = useSave()
  const { last, papers } = news
  const [all, setAll] = useState(papers.length <= SHOWN)
  const [open, setOpen] = useState<string | null>(null)
  /** The form just closed, whose paper's button takes the focus back. */
  const [closed, setClosed] = useState<string | null>(null)
  /** The News Item made for each paper, by the paper's ID. */
  const [added, setAdded] = useState<Record<string, string>>({})
  const [undoing, setUndoing] = useState<string | null>(null)

  const shown = all ? papers : papers.slice(0, SHOWN)
  const oldest = shown.at(-1)?.months ?? 0
  const months = Array.from({ length: oldest + 1 }, (_, ago) => ({
    ago,
    papers: shown.filter((paper) => paper.months === ago),
  })).filter((month) => month.papers.length || month.ago < MAX_EMPTY_MONTHS)

  const close = (paper: Announceable) => {
    setOpen(null)
    setClosed(paper.id)
  }

  const undo = async (paper: Announceable) => {
    setUndoing(paper.id)
    try {
      await save('DELETE', `/news/${added[paper.id]}`)
      setAdded(({ [paper.id]: _, ...rest }) => rest)
    } catch (error) {
      toast.error(messageOf(error))
    }
    setUndoing(null)
  }

  return (
    <section className="card labkit-widget" id="news">
      <header>
        <h2>Papers you haven’t announced</h2>
        <Button buttonStyle="secondary" el="link" margin={false} to={news.createHref}>
          Write news
        </Button>
      </header>
      <ol className="labkit-feed">
        {months.map((month) => (
          <li data-empty={!month.papers.length || undefined} key={month.ago}>
            <small>{month.ago === 0 ? 'Now' : monthName(month.ago)}</small>
            <ul>
              {month.papers.map((paper) => (
                <li data-added={paper.id in added || undefined} key={paper.id}>
                  {open === paper.id ? (
                    <Announce
                      onAdded={(id) => {
                        setAdded((ids) => ({ ...ids, [paper.id]: id }))
                        close(paper)
                      }}
                      onCancel={() => close(paper)}
                      paper={paper}
                    />
                  ) : (
                    <button
                      // oxlint-disable-next-line jsx-a11y/no-autofocus
                      autoFocus={closed === paper.id}
                      aria-label={`${paper.id in added ? 'Undo' : 'Announce'}: ${paper.title}`}
                      disabled={undoing === paper.id}
                      onClick={() => (paper.id in added ? void undo(paper) : setOpen(paper.id))}
                      type="button"
                    >
                      <span>
                        <strong>{paper.title}</strong>
                        <small>{paper.meta}</small>
                      </span>
                      <span className="labkit-feed__do">
                        {paper.id in added ? 'Added. Undo' : 'Announce'}
                        {!(paper.id in added) && <ArrowRight aria-hidden size={16} />}
                      </span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
        {!all && (
          <li data-more>
            <small />
            <button onClick={() => setAll(true)} type="button">
              Show {papers.length - SHOWN} more
            </button>
          </li>
        )}
        <li>
          <small>{monthName(last.months)}</small>
          <a className="labkit-feed__last" href={last.href}>
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            {last.photo && <img alt="" src={last.photo} />}
            <span>
              <strong>{last.title}</strong>
              <small>Your last news, {longMonth(last.date)}</small>
            </span>
          </a>
        </li>
      </ol>
    </section>
  )
}

function Announce(props: {
  onAdded: (id: string) => void
  onCancel: () => void
  paper: Announceable
}) {
  const { paper } = props
  const save = useSave()
  const [title, setTitle] = useState(`New paper: ${paper.title}`)
  const [description, setDescription] = useState('')
  const [type, setType] = useState('academic')
  const [busy, setBusy] = useState(false)
  const ready = title.trim() && description.trim()

  return (
    <form
      className="labkit-feed__form"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!ready || busy) return
        setBusy(true)
        const { date, precision } = dated(paper.date)
        try {
          props.onAdded(
            await save('POST', '/news', {
              date,
              datePrecision: precision,
              description: description.trim(),
              title: title.trim(),
              type,
            }),
          )
        } catch (error) {
          toast.error(messageOf(error))
          setBusy(false)
        }
      }}
    >
      <label>
        Title
        <input onChange={(event) => setTitle(event.target.value)} type="text" value={title} />
      </label>
      <label>
        A sentence or two about it
        <textarea
          // The title is already filled in, so this is the next thing to write.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          value={description}
        />
      </label>
      <label>
        Kind of news
        <select onChange={(event) => setType(event.target.value)} value={type}>
          {TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <div className="labkit-todo__buttons">
        <Button disabled={!ready || busy} margin={false} size="large" type="submit">
          {busy ? 'Adding' : 'Add to the site'}
        </Button>
        <Button
          buttonStyle="ghost"
          disabled={busy}
          margin={false}
          onClick={props.onCancel}
          size="large"
        >
          Cancel
        </Button>
        <small>Dated {longMonth(paper.date)}, when the paper came out.</small>
      </div>
    </form>
  )
}
