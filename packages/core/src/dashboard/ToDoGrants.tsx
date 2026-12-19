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

/** Long enough to read and undo several at once. */
const UNDO_MS = 10_000

/** Grants past their end date but still marked active. Each answer saves at once. */
export function ToDoGrants({ grants }: { grants: EndedGrant[] }) {
  const save = useSave()
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [at, setAt] = useState(0)
  const [extending, setExtending] = useState(false)
  const list = useRef<HTMLOListElement>(null)
  const saving = useRef(Promise.resolve())

  const thisYear = new Date().getUTCFullYear()
  const grant = grants[at]!
  const value = answers[grant.id]
  const open = grants.filter((g) => !(g.id in answers))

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
  const forget = (ids: string[]) =>
    setAnswers((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id))))

  /** Saves one grant after another, behind any still saving: SQLite takes one write at once. */
  const saveEach = (
    some: EndedGrant[],
    body: (grant: EndedGrant) => object,
    then: (saved: EndedGrant[], failed: EndedGrant[]) => void,
  ) => {
    saving.current = saving.current.then(async () => {
      const saved: EndedGrant[] = []
      const failed: EndedGrant[] = []
      let problem = ''
      for (const g of some) {
        try {
          await save('PATCH', `/grants/${g.id}`, body(g))
          saved.push(g)
        } catch (error) {
          failed.push(g)
          problem = `${g.title}: ${messageOf(error)}`
        }
      }
      then(saved, failed)
      if (problem) toast.error(problem)
    })
  }

  const undo = (some: EndedGrant[], given: Answer) =>
    saveEach(
      some,
      (g) => (given === 'over' ? { status: 'active' } : { endDate: g.endDate }),
      (saved) => forget(saved.map(({ id }) => id)),
    )

  const answer = (some: EndedGrant[], given: Answer) => {
    // Shown at once, and taken back if it doesn't save.
    setAnswers((all) => ({ ...all, ...Object.fromEntries(some.map(({ id }) => [id, given])) }))
    const order = grants.map((_, i) => (at + 1 + i) % grants.length)
    go(order.find((i) => open.includes(grants[i]!) && !some.includes(grants[i]!)) ?? at)

    saveEach(
      some,
      (g) => (given === 'over' ? { status: 'completed' } : { endDate: endOf(g, given) }),
      (saved, failed) => {
        forget(failed.map(({ id }) => id))
        if (!saved.length) return
        const what = saved.length === 1 ? saved[0]!.title : plural(saved.length)
        toast.success(given === 'over' ? `Over: ${what}` : `Until ${given}: ${what}`, {
          action: { label: 'Undo', onClick: () => undo(saved, given) },
          duration: UNDO_MS,
        })
      },
    )
  }

  return (
    <section className="card labkit-widget" id="grants">
      <header>
        <h2>Are these grants over?</h2>
        <small role="status">{open.length ? `${plural(open.length)} left` : 'All done'}</small>
      </header>
      <div className="labkit-grants">
        <div className="labkit-grants__stage">
          <div key={grant.id}>
            <a href={grant.href}>{grant.title}</a>
            <p>
              Ended <strong>{yearOf(grant)}</strong>
              {grant.funder && `. ${grant.funder}`}
            </p>
            <p>
              {value === undefined
                ? 'Your site still says it’s active.'
                : value === 'over'
                  ? 'Your site now says it’s over.'
                  : `It now runs until ${value}.`}
            </p>
          </div>
          {value !== undefined ? (
            <div className="labkit-todo__buttons">
              <Button
                buttonStyle="secondary"
                margin={false}
                onClick={() => undo([grant], value)}
                size="large"
              >
                Undo
              </Button>
            </div>
          ) : extending ? (
            <form
              className="labkit-todo__buttons"
              onSubmit={(event) => {
                event.preventDefault()
                const year = Number(new FormData(event.currentTarget).get('year'))
                if (year) answer([grant], year)
              }}
            >
              <label>
                New end year
                <input
                  // Pressing "Still running" asks for this, so it is the next thing to type.
                  // oxlint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  defaultValue={thisYear + 1}
                  max={thisYear + 50}
                  min={thisYear}
                  name="year"
                  required
                  type="number"
                />
              </label>
              <Button margin={false} size="large" type="submit">
                Save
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
              <Button margin={false} onClick={() => answer([grant], 'over')} size="large">
                It’s over
              </Button>
              <Button
                buttonStyle="secondary"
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
            {grants.map((g, i) => {
              const given = answers[g.id]
              return (
                <li key={g.id}>
                  <button
                    aria-current={i === at ? 'step' : undefined}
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
          {open.length > 1 && (
            <div className="labkit-todo__buttons">
              <Button buttonStyle="ghost" margin={false} onClick={() => answer(open, 'over')}>
                {open.length < grants.length
                  ? `The other ${open.length} are over`
                  : 'They’re all over'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
