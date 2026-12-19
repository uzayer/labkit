'use client'
import { Button, TextInput } from '@payloadcms/ui'
import React, { useState } from 'react'

import { ORGANIZATION_TYPES } from '../collections/Organizations/types'
import type { OrganizationCandidate, RorLookup } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'
import { useFillForm } from './useFillForm'

const TITLE = 'Which organization?'

/** A link, or a ROR ID on its own. Anything else is searched for as a name. */
const isRorLike = (text: string) => /ror\.org|^https?:|^0[a-z0-9]{6}\d{2}$/i.test(text)

const typeLabel = (type?: string | null) =>
  ORGANIZATION_TYPES.find(({ value }) => value === type)?.label

/**
 * Fills in a new Organization from ROR, the public registry of research organizations. The
 * editor picks it from what ROR finds for a name, or pastes its ROR link.
 */
export function AddByRor() {
  const { post } = useApi()
  const { fill } = useFillForm()
  const openRecord = useOpenRecord()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)
  const [found, setFound] = useState<OrganizationCandidate[]>([])
  const byName = Boolean(text.trim()) && !isRorLike(text.trim())

  const search = async () => {
    setBusy(true)
    setMessage(null)
    setFound([])
    const { data, error } = await post<{ organizations: OrganizationCandidate[] }>(
      '/labkit/organizations/search',
      { name: text },
      'The search didn’t work. Try again, or fill in the form below.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    setFound(data.organizations)
    setMessage(
      data.organizations.length
        ? { text: 'Is it one of these? If not, fill in the form below.' }
        : {
            error: true,
            text: 'Nothing was found for that name. Check the spelling, or fill in the form below.',
          },
    )
  }

  const look = async (ror: string) => {
    setBusy(true)
    setMessage(null)
    const { data, error } = await post<RorLookup>(
      '/labkit/organizations/from-ror',
      { ror },
      'ROR could not be reached. Try again, or fill in the form below.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    setFound([])
    if (data.status === 'exists') {
      return setMessage(openRecord('organizations', data.id, `${data.name} is already here.`))
    }
    const { status: _, ...values } = data
    setMessage({ text: fill(values) })
  }

  return (
    <QuickStart
      action={byName || !text.trim() ? 'Search' : 'Fill in'}
      busy={busy}
      busyAction="Looking it up…"
      disabled={!text.trim()}
      hint="Type its name and pick it from ROR, the public list of research organizations. The name, type, country and website are filled in for you."
      message={message}
      onSubmit={() => void (byName ? search() : look(text))}
      results={
        found.length > 0 && (
          <ul className="labkit-quick-start__papers">
            {found.map(({ country, here, name, ror, type }) => (
              <li key={ror}>
                <span>
                  {name}
                  <small>
                    {[here && 'Already here', typeLabel(type), country].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <Button
                  aria-label={here ? `Open ${name}` : `Use ${name}`}
                  buttonStyle="secondary"
                  disabled={busy}
                  margin={false}
                  onClick={() => void look(ror)}
                  size="large"
                >
                  {here ? 'Open it' : 'Use this'}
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
          setFound([])
          setMessage(null)
        }}
        path="labkit-ror"
        placeholder="BRAC University, or a ror.org link"
        value={text}
      />
    </QuickStart>
  )
}
