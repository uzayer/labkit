'use client'
import { Button, toast } from '@payloadcms/ui'
import { Check } from 'lucide-react'
import React, { useEffect, useId, useRef, useState } from 'react'

import type { Detail } from './todoData'
import { messageOf, useSave } from './useSave'

type Tab = 'papers' | 'people'

const TABS = {
  papers: {
    action: 'Add links',
    excuse: 'No link exists',
    excuseField: 'noLink',
    label: 'of papers can be opened',
    missing: 'have no link',
    path: '/publications',
  },
  people: {
    action: 'Add photos',
    excuse: 'They’d rather not',
    excuseField: 'noPhoto',
    label: 'of people have a photo',
    missing: 'have none',
    path: '/team',
  },
}

/** Papers without a link and people without a photo, drawn as gaps and filled one by one. */
export function ToDoDetails({ papers, people }: { papers: Detail[]; people: Detail[] }) {
  const groups = { papers, people }
  const save = useSave()
  const [fixed, setFixed] = useState<string[]>([])
  const [excused, setExcused] = useState(() =>
    [...papers, ...people].filter((detail) => detail.excused).map(({ id }) => id),
  )
  const isExcused = (detail: Detail) => excused.includes(detail.id)
  const isGap = (detail: Detail) => !detail.ok && !fixed.includes(detail.id) && !isExcused(detail)
  const [tab, setTab] = useState<Tab>(papers.some(isGap) ? 'papers' : 'people')
  const [selected, setSelected] = useState<string | null>(null)
  const gaps = groups[tab].filter(isGap)
  const current = gaps.find((detail) => detail.id === selected)

  /** The gap after this one, going round, so skipping never ends the list early. */
  const next = () => gaps[(gaps.indexOf(current!) + 1) % gaps.length]!.id

  const leaveOut = async (detail: Detail) => {
    const { excuse, excuseField, path } = TABS[tab]
    await save('PATCH', `${path}/${detail.id}`, { [excuseField]: true })
    setSelected(gaps.length > 1 ? next() : null)
    setExcused((ids) => [...ids, detail.id])
    toast.success(`${excuse}: ${detail.label}`, {
      action: {
        label: 'Undo',
        onClick: () =>
          void save('PATCH', `${path}/${detail.id}`, { [excuseField]: false }).then(
            () => setExcused((ids) => ids.filter((id) => id !== detail.id)),
            (error) => toast.error(messageOf(error)),
          ),
      },
    })
  }

  const titleOf = (detail: Detail) =>
    isExcused(detail) ? `${detail.label} (${TABS[tab].excuse})` : detail.label

  return (
    <section className="card labkit-widget" id="details">
      <h2>Fill in the details</h2>
      <div className="labkit-scores">
        {(['papers', 'people'] as const).map((key) => {
          const all = groups[key].filter((detail) => !isExcused(detail))
          if (!all.length) return null
          const left = all.filter(isGap).length
          return (
            <div data-on={tab === key || undefined} key={key}>
              <button
                aria-pressed={tab === key}
                onClick={() => {
                  setTab(key)
                  setSelected(null)
                }}
                type="button"
              >
                <strong>
                  {Math.floor(((all.length - left) / all.length) * 100)}
                  <sup>%</sup>
                </strong>
                <span>
                  {TABS[key].label}
                  <small>{left ? `${left} ${TABS[key].missing}` : 'All done'}</small>
                </span>
              </button>
              {left > 0 && !(current && tab === key) && (
                <Button
                  buttonStyle={tab === key ? 'primary' : 'secondary'}
                  margin={false}
                  onClick={() => {
                    setTab(key)
                    setSelected(all.find(isGap)!.id)
                  }}
                  size="large"
                >
                  {TABS[key].action}
                </Button>
              )}
            </div>
          )
        })}
      </div>

      {gaps.length === 0 && (
        <p className="labkit-todo__done" role="status">
          <Check aria-hidden size={16} />
          All done
        </p>
      )}
      {tab === 'papers' ? (
        <div
          aria-label={`Papers by year. ${gaps.length} ${TABS.papers.missing}.`}
          className="labkit-skyline"
          role="img"
        >
          {[...new Set(papers.map((paper) => paper.year))].map((year) => {
            const inYear = papers.filter((paper) => paper.year === year)
            // What was missing stays on top, so a fix doesn't shuffle the tower.
            const tower = [...inYear.filter((p) => !p.ok), ...inYear.filter((p) => p.ok)]
            return (
              <div key={year}>
                {tower.map((paper) => (
                  <span
                    data-current={paper === current || undefined}
                    data-excused={isExcused(paper) || undefined}
                    data-gap={isGap(paper) || undefined}
                    data-new={fixed.includes(paper.id) || undefined}
                    key={paper.id}
                    title={titleOf(paper)}
                  />
                ))}
                <small>
                  <span>{String(year).slice(0, 2)}</span>
                  {String(year).slice(2)}
                </small>
              </div>
            )
          })}
        </div>
      ) : (
        <Faces>
          {people.map((person) => {
            const face = person.photo ? (
              // oxlint-disable-next-line nextjs/no-img-element
              <img alt="" loading="lazy" src={person.photo} />
            ) : (
              person.label
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((word) => word[0])
                .filter((_, i, all) => i === 0 || i === all.length - 1)
            )
            return isGap(person) ? (
              <button
                aria-label={`Fix ${person.label}`}
                aria-pressed={person === current}
                key={person.id}
                onClick={() => setSelected(person.id)}
                tabIndex={person === (current ?? gaps[0]) ? 0 : -1}
                title={person.label}
                type="button"
              >
                {face}
              </button>
            ) : (
              <span
                data-new={fixed.includes(person.id) || undefined}
                key={person.id}
                title={titleOf(person)}
              >
                {face}
              </span>
            )
          })}
        </Faces>
      )}

      {/* Below the picture, so opening it doesn't move what was just pressed. */}
      {current && (
        <div className="labkit-job">
          <div className="labkit-job__head">
            <small aria-live="polite">{gaps.length} to go</small>
            <span>
              {gaps.length > 1 && (
                <Button buttonStyle="ghost" margin={false} onClick={() => setSelected(next())}>
                  Skip
                </Button>
              )}
              <Button buttonStyle="ghost" margin={false} onClick={() => setSelected(null)}>
                Stop
              </Button>
            </span>
          </div>
          <Fix
            detail={current}
            key={current.id}
            onFixed={() => {
              setSelected(gaps.length > 1 ? next() : null)
              setFixed((ids) => [...ids, current.id])
            }}
            onLeaveOut={() => leaveOut(current)}
            tab={tab}
          />
        </div>
      )}
    </section>
  )
}

/** One tab stop. Arrow keys move between the people without a photo. */
function Faces({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div
      aria-label="People without a photo"
      className="labkit-faces"
      onKeyDown={(event) => {
        const step = { ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1 }[event.key]
        if (!step) return
        event.preventDefault()
        const buttons = [...(box.current?.querySelectorAll('button') ?? [])]
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
        buttons[(at + step + buttons.length) % buttons.length]?.focus()
      }}
      ref={box}
      role="group"
    >
      {children}
    </div>
  )
}

function Fix({
  detail,
  onFixed,
  onLeaveOut,
  tab,
}: {
  detail: Detail
  onFixed: () => void
  onLeaveOut: () => Promise<void>
  tab: Tab
}) {
  const save = useSave()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  const run = async (change: () => Promise<unknown>, done = onFixed) => {
    setBusy(true)
    setError('')
    try {
      await change()
      done()
    } catch (failure) {
      const message = messageOf(failure)
      // Payload's own words for a DOI that is taken.
      setError(/unique/i.test(message) ? 'Another paper here already has this DOI.' : message)
      setBusy(false)
    }
  }

  const addLink = () => {
    const text = value.trim()
    const doi = text.match(
      /^(?:(?:https?:\/\/)?(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/\S+)$/i,
    )?.[1]
    if (!doi && !/^https?:\/\//i.test(text)) {
      return setError('Use a DOI like 10.1145/3313831 or a full web address.')
    }
    void run(() =>
      save('PATCH', `/publications/${detail.id}`, doi ? { doi } : { externalUrl: text }),
    )
  }

  const addPhoto = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('That isn’t an image. Try a JPG or PNG.')
    void run(async () => {
      const form = new FormData()
      form.append('file', file)
      form.append('_payload', JSON.stringify({ alt: detail.label }))
      const photo = await save('POST', '/media', form)
      await save('PATCH', `/team/${detail.id}`, { photo })
    })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (tab === 'papers' && !busy) addLink()
      }}
    >
      <p>
        <a href={detail.href}>{detail.label}</a>
        {detail.year && <small>{detail.year}</small>}
      </p>
      <div className="labkit-job__field">
        {tab === 'papers' ? (
          <>
            <input
              aria-describedby={error ? errorId : undefined}
              aria-invalid={Boolean(error) || undefined}
              aria-label={`DOI or link for ${detail.label}`}
              autoComplete="off"
              onChange={(event) => {
                setValue(event.target.value)
                setError('')
              }}
              placeholder="Paste a DOI or link"
              readOnly={busy}
              ref={input}
              type="text"
              value={value}
            />
            <Button disabled={busy || !value.trim()} margin={false} size="large" type="submit">
              {busy ? 'Saving' : 'Save'}
            </Button>
          </>
        ) : (
          <label className="labkit-job__file" data-busy={busy || undefined}>
            <input
              accept="image/*"
              aria-describedby={error ? errorId : undefined}
              aria-label={`Choose a photo of ${detail.label}`}
              disabled={busy}
              onChange={(event) => addPhoto(event.target.files?.[0])}
              ref={input}
              type="file"
            />
            {busy ? 'Saving' : 'Choose a photo'}
          </label>
        )}
        <Button
          buttonStyle="ghost"
          disabled={busy}
          margin={false}
          onClick={() => void run(onLeaveOut, () => {})}
          size="large"
        >
          {TABS[tab].excuse}
        </Button>
      </div>
      {error && (
        <small className="labkit-job__error" id={errorId} role="alert">
          {error}
        </small>
      )}
    </form>
  )
}
