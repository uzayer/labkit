'use client'
import { TextInput } from '@payloadcms/ui'
import React, { useState } from 'react'

import type { OrcidLookup } from '../ingestion/lookups'
import { QuickStart, type QuickStartMessage, useApi, useOpenRecord } from './QuickStart'
import { useFillForm } from './useFillForm'

const TITLE = 'Have an ORCID?'

/** Fills in a new person from their public ORCID record. */
export function AddByOrcid() {
  const { post } = useApi()
  const { fill, isFree } = useFillForm()
  const openRecord = useOpenRecord()
  const [orcid, setOrcid] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<QuickStartMessage | null>(null)

  const look = async () => {
    setBusy(true)
    setMessage(null)
    const { data, error } = await post<OrcidLookup>(
      '/labkit/team/from-orcid',
      { orcid },
      'ORCID could not be reached. Try again, or fill in the form below.',
    )
    setBusy(false)
    if (error !== undefined) return setMessage({ error: true, text: error })
    if (data.status === 'exists') {
      return setMessage(
        openRecord('team', data.id, `${data.name || 'This person'} is already here.`),
      )
    }
    const text = fill({
      firstName: data.firstName,
      lastName: data.lastName,
      orcid: data.orcid,
      affiliation: data.affiliation,
      // It would print over an affiliation someone chose.
      ...(isFree('affiliation') && { affiliationLabel: data.affiliationLabel }),
    })
    setMessage({
      text: data.firstName ? text : `${text} Their name is private on ORCID, so type it yourself.`,
    })
  }

  return (
    <QuickStart
      action="Fill in"
      busy={busy}
      busyAction="Looking it up…"
      disabled={!orcid.trim()}
      hint="Paste it, or a link to their ORCID page. Their name and current affiliation are filled in for you."
      message={message}
      onSubmit={() => void look()}
      title={TITLE}
    >
      <TextInput
        htmlAttributes={{ 'aria-label': TITLE }}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => setOrcid(event.target.value)}
        path="labkit-orcid"
        placeholder="0000-0002-1825-0097"
        value={orcid}
      />
    </QuickStart>
  )
}
