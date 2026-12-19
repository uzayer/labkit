'use client'
import { Button, ReactSelect, SetStepNav, useConfig } from '@payloadcms/ui'
import React, { useCallback, useState } from 'react'

import { Actions, ImportProgress, request, type RunState } from '../onboarding/ImportProgress'
import { messageOf } from './useSave'

interface Person {
  name: string
  orcid: string
}

/** The Import page's endpoints (onboarding/endpoints.ts). */
const ENDPOINTS = '/labkit/import'
const STEP_NAV = [{ label: 'Import from ORCID' }]
const WHOSE = 'Whose papers?'

const idIn = (text: string) => text.match(/\d{4}-?\d{4}-?\d{4}-?\d{3}[\dX]/i)?.[0] ?? text.trim()

/** Picks a person, then their papers that aren't here yet, then imports those. */
export function Import({ people, running }: { people: Person[]; running: RunState | null }) {
  const { config } = useConfig()
  const base = `${config.serverURL}${config.routes.api}`
  const api = useCallback((path: string) => base + path, [base])
  const [run, setRun] = useState(running)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const options = people.map(({ name, orcid }) => ({ label: name, value: orcid }))
  const whose = people.find(({ orcid }) => orcid === (run ? run.orcidId : typed))?.name

  const find = async () => {
    setBusy(true)
    setError('')
    try {
      setRun(
        await request<RunState>(api(`${ENDPOINTS}/stage`), {
          method: 'POST',
          body: JSON.stringify({ orcid: idIn(typed) }),
        }),
      )
    } catch (failure) {
      setError(messageOf(failure))
    }
    setBusy(false)
  }

  const another = () => {
    setRun(null)
    setTyped('')
  }

  return (
    <div className="labkit-todo labkit-import">
      <SetStepNav nav={STEP_NAV} />
      <h1>Import from ORCID</h1>
      {run ? (
        <section className="card labkit-widget">
          <h2>{whose ?? run.orcidId}</h2>
          {run.status === 'staged' && run.candidates.some(({ here }) => !here) && (
            <p>
              ORCID lists a whole career. Tick the lab’s papers. Co-authors who aren’t here yet are
              added hidden.
            </p>
          )}
          <ImportProgress
            adminRoute={config.routes.admin}
            after={<Button onClick={another}>Import someone else’s</Button>}
            api={api}
            endpoints={ENDPOINTS}
            key={run.id}
            onBack={another}
            onRun={setRun}
            run={run}
          />
        </section>
      ) : (
        <form
          className="card labkit-widget"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy && typed.trim()) void find()
          }}
        >
          <h2>{WHOSE}</h2>
          {people.length > 0 && (
            <ReactSelect
              aria-label={WHOSE}
              disabled={busy}
              onChange={(option) => {
                setTyped((option as unknown as { value: string } | null)?.value ?? '')
                setError('')
              }}
              options={options}
              placeholder="Choose a person"
              value={options.find(({ value }) => value === typed)}
            />
          )}
          <label>
            {people.length > 0 ? 'Or their ORCID iD' : 'Their ORCID iD'}
            <input
              aria-describedby="labkit-import-error"
              aria-invalid={Boolean(error) || undefined}
              autoComplete="off"
              onChange={(event) => {
                setTyped(event.target.value)
                setError('')
              }}
              placeholder="0000-0002-1825-0097"
              readOnly={busy}
              type="text"
              value={typed}
            />
          </label>
          <small className="labkit-import__error" id="labkit-import-error" role="alert">
            {error}
          </small>
          <Actions>
            <Button disabled={busy || !typed.trim()} margin={false} size="large" type="submit">
              {busy ? 'Asking ORCID…' : 'Find papers'}
            </Button>
          </Actions>
        </form>
      )}
    </div>
  )
}
