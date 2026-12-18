'use client'
import { TextInput } from '@payloadcms/ui'
import React, { useState } from 'react'

import type { RorLookup } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'
import { useFillForm } from './useFillForm'

const TITLE = 'Have a ROR link?'

/** Fills in a new Organization from ROR, the public registry of research organizations. */
export function AddByRor() {
  const { post } = useApi()
  const { fill } = useFillForm()
  const openRecord = useOpenRecord()
  const [ror, setRor] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  const look = async () => {
    setBusy(true)
    setMessage(null)
    const { data, error } = await post<RorLookup>(
      '/labkit/organizations/from-ror',
      { ror },
      'ROR could not be reached. Try again, or fill in the form below.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    if (data.status === 'exists') {
      return setMessage(openRecord('organizations', data.id, `${data.name} is already here.`))
    }
    const { status: _, ...values } = data
    setMessage({ text: fill(values) })
  }

  return (
    <QuickStart
      action="Fill in"
      busy={busy}
      busyAction="Looking it up…"
      disabled={!ror.trim()}
      hint="Find the organization on ror.org and paste its link. The name, type, country and website are filled in for you."
      message={message}
      onSubmit={() => void look()}
      title={TITLE}
    >
      <TextInput
        htmlAttributes={{ 'aria-label': TITLE }}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => setRor(event.target.value)}
        path="labkit-ror"
        placeholder="https://ror.org/05wdbfp45"
        value={ror}
      />
    </QuickStart>
  )
}
