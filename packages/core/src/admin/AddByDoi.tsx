'use client'
import { Button, TextInput, toast, useConfig } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import './index.scss'

/** Pastes a DOI, gets a filled-in Publication to check. Only on a new record. */
export function AddByDoi() {
  const { config } = useConfig()
  const router = useRouter()
  const [doi, setDoi] = useState('')
  const [busy, setBusy] = useState(false)

  const add = async () => {
    if (busy || !doi.trim()) return
    setBusy(true)
    try {
      const response = await fetch(
        `${config.serverURL}${config.routes.api}/labkit/publications/from-doi`,
        {
          method: 'POST',
          body: JSON.stringify({ doi }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        },
      )
      const result = (await response.json()) as { error?: string; id?: string; status?: string }
      if (!response.ok || !result.id) {
        toast.error(result.error ?? 'The paper’s details could not be fetched. Try again.')
        return
      }
      toast.success(
        result.status === 'exists'
          ? 'This paper is already here.'
          : 'Filled in. Check it, then tick “Show on the site” and save.',
      )
      router.push(`${config.routes.admin}/collections/publications/${result.id}`)
    } catch {
      toast.error('The paper’s details could not be fetched. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="labkit-doi">
      <h3>Have a DOI?</h3>
      <p>
        Paste it, or a link with one in it. The title, authors, venue and abstract are filled in for
        you, and the paper stays hidden until you have checked it.
      </p>
      <div className="labkit-doi__row">
        <TextInput
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setDoi(event.target.value)}
          onKeyDown={(event) => {
            // Enter would otherwise save the empty form around this box.
            if (event.key !== 'Enter') return
            event.preventDefault()
            void add()
          }}
          path="labkit-doi"
          placeholder="10.1145/3313831.3376778"
          value={doi}
        />
        <Button disabled={busy || !doi.trim()} margin={false} onClick={() => void add()}>
          {busy ? 'Looking it up…' : 'Fill in'}
        </Button>
      </div>
    </div>
  )
}
