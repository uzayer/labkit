'use client'
import { Button, toast } from '@payloadcms/ui'
import { Check, RotateCw } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import type { EndedGrant } from './todoData'
import { messageOf, useSave } from './useSave'

/** It's over, or the year it now ends. */
type Answer = 'over' | number

const yearOf = (grant: EndedGrant) => new Date(grant.endDate).getUTCFullYear()

/** A year on its own is stored as its 1 January, unless this grant's dates are exact. */
const endOf = (grant: EndedGrant, year: number) =>
  `${year}-${grant.precision === 'day' || grant.precision === 'month' ? '12-31' : '01-01'}T12:00:00.000Z`

const plural = (n: number) => `${n} ${n === 1 ? 'grant' : 'grants'}`

/** Grants past their end date but still marked active. Answers are a draft until saved. */
export function ToDoGrants({ grants }: { grants: EndedGrant[] }) {
  const save = useSave()
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [saved, setSaved] = useState<Record<string, Answer>>({})
  const [at, setAt] = useState(0)
  const [extending, setExtending] = useState(false)
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLOListElement>(null)

  const thisYear = new Date().getUTCFullYear()
  const open = grants.filter((g) => !(g.id in saved))
  const grant = open[at] ?? open[0]
  const unanswered = open.filter((g) => !(g.id in answers))
  const ready = open.length - unanswered.length

  // Keep the current row in view without moving the page.
  useEffect(() => {
    const row = list.current?.children[at] as HTMLElement | undefined
    if (!row || !list.current) return
    const { clientHeight, scrollTop } = list.current
    if (row.offsetTop < scrollTop) list.current.scrollTop = row.offsetTop
    else if (row.offsetTop + row.offsetHeight > scrollTop + clientHeight) {
      list.current.scrollTop = row.offsetTop + row.offsetHeight - clientHeight
    }
  }, [at])

  const go = (index: number) => {
    setAt(index)
    setExtending(false)
  }
  const answer = (id: string, value: Answer) => {
    setAnswers((all) => ({ ...all, [id]: value }))
    const order = open.map((_, i) => (at + 1 + i) % open.length)
    go(order.find((i) => open[i]!.id !== id && !(open[i]!.id in answers)) ?? at)
  }

  const commit = async () => {
    setBusy(true)
    const done: Record<string, Answer> = {}
    let failed = ''
    // One at a time: SQLite takes one write at once.
    for (const g of open) {
      const value = answers[g.id]
      if (value === undefined) continue
      try {
        await save(
          'PATCH',
          `/grants/${g.id}`,
          value === 'over' ? { status: 'completed' } : { endDate: endOf(g, value) },
        )
        done[g.id] = value
      } catch (error) {
        failed = `${g.title}: ${messageOf(error)}`
      }
    }
    setSaved((all) => ({ ...all, ...done }))
    setAnswers((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !(id in done))))
    go(0)
    setBusy(false)
    if (failed) toast.error(failed)
  }

  const undo = async () => {
    setBusy(true)
    const back: string[] = []
    let failed = ''
    for (const g of grants) {
      if (!(g.id in saved)) continue
      try {
        await save(
          'PATCH',
          `/grants/${g.id}`,
          saved[g.id] === 'over' ? { status: 'active' } : { endDate: g.endDate },
        )
        back.push(g.id)
      } catch (error) {
        failed = `${g.title}: ${messageOf(error)}`
      }
    }
    setSaved((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !back.includes(id))))
    setBusy(false)
    if (failed) toast.error(failed)
  }

  const savedCount = Object.keys(saved).length
  const value = grant && answers[grant.id]

  return (
    <section className="card labkit-widget" id="grants">
      <h2>Are these grants over?</h2>
      {savedCount > 0 && (
        <p className="labkit-todo__done" role="status">
          <Check aria-hidden size={16} />
          {plural(savedCount)} updated
          <Button buttonStyle="ghost" disabled={busy} margin={false} onClick={() => void undo()}>
            Undo
          </Button>
        </p>
      )}
      {grant && (
        <div className="labkit-grants">
          <div className="labkit-grants__stage">
            <div key={grant.id}>
              <a href={grant.href}>{grant.title}</a>
              <p>
                Ended <strong>{yearOf(grant)}</strong>
                {grant.funder && `. ${grant.funder}`}
              </p>
              <p>Your site still says it’s active.</p>
            </div>
            {extending ? (
              <form
                className="labkit-todo__buttons"
                onSubmit={(event) => {
                  event.preventDefault()
                  const year = Number(new FormData(event.currentTarget).get('year'))
                  if (year) answer(grant.id, year)
                }}
              >
                <label>
                  New end year
                  <input
                    // Pressing "Still running" asks for this, so it is the next thing to type.
                    // oxlint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                    defaultValue={typeof value === 'number' ? value : thisYear + 1}
                    max={thisYear + 50}
                    min={thisYear}
                    name="year"
                    required
                    type="number"
                  />
                </label>
                <Button margin={false} size="large" type="submit">
                  Set
                </Button>
                <Button
                  buttonStyle="ghost"
                  margin={false}
                  onClick={() => setExtending(false)}
                  size="large"
                >
                  Cancel
                </Button>
              </form>
            ) : (
              <div className="labkit-todo__buttons">
                <Button
                  aria-pressed={value === 'over'}
                  disabled={busy}
                  margin={false}
                  onClick={() => answer(grant.id, 'over')}
                  size="large"
                >
                  It’s over
                </Button>
                <Button
                  aria-pressed={typeof value === 'number'}
                  buttonStyle="secondary"
                  disabled={busy}
                  margin={false}
                  onClick={() => setExtending(true)}
                  size="large"
                >
                  Still running
                </Button>
              </div>
            )}
          </div>
          <div className="labkit-grants__list">
            <ol ref={list}>
              {open.map((g, i) => {
                const given = answers[g.id]
                return (
                  <li key={g.id}>
                    <button
                      aria-current={g === grant ? 'step' : undefined}
                      data-answered={given !== undefined || undefined}
                      onClick={() => go(i)}
                      type="button"
                    >
                      <span aria-hidden className="labkit-grants__dot">
                        {given === 'over' && <Check size={12} />}
                        {typeof given === 'number' && <RotateCw size={10} />}
                      </span>
                      <span title={g.title}>{g.title}</span>
                      <small>
                        {given === undefined
                          ? yearOf(g)
                          : given === 'over'
                            ? 'Over'
                            : `Until ${given}`}
                      </small>
                    </button>
                  </li>
                )
              })}
            </ol>
            <div className="labkit-todo__buttons">
              <Button disabled={!ready || busy} margin={false} onClick={() => void commit()}>
                {busy
                  ? 'Saving'
                  : ready
                    ? `Save ${ready} ${ready === 1 ? 'answer' : 'answers'}`
                    : 'Save'}
              </Button>
              {unanswered.length > 1 && (
                <Button
                  buttonStyle="ghost"
                  disabled={busy}
                  margin={false}
                  onClick={() =>
                    setAnswers((all) => ({
                      ...Object.fromEntries(unanswered.map((g) => [g.id, 'over' as const])),
                      ...all,
                    }))
                  }
                >
                  {ready ? `The other ${unanswered.length} are over` : 'They’re all over'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
