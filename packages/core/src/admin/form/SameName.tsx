'use client'
import { Link, useConfig, useDebounce, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { useApi } from '../QuickStart'
import './form.scss'

type Found = {
  displayInWebsite?: boolean | null
  firstName?: string | null
  id: string
  lastName?: string | null
  name?: string | null
}

const same = (a?: string | null, b?: string | null) =>
  a?.trim().toLowerCase() === b?.trim().toLowerCase()

/** Imports keep every co-author here, hidden, so a new member may already have a record. */
export function SameName() {
  const { config } = useConfig()
  const { id } = useDocumentInfo()
  const { find } = useApi()
  const first = useDebounce(
    useFormFields(([fields]) => fields.firstName?.value as string),
    300,
  )
  const last = useDebounce(
    useFormFields(([fields]) => fields.lastName?.value as string),
    300,
  )
  const [found, setFound] = useState<Found[]>([])
  const asked = Boolean(!id && first?.trim() && last?.trim())

  useEffect(() => {
    if (!asked) return
    let current = true
    void find<Found>(
      'team',
      {
        limit: '50',
        sort: '-displayInWebsite',
        'select[name]': 'true',
        'select[firstName]': 'true',
        'select[lastName]': 'true',
        'select[displayInWebsite]': 'true',
        // `like` ignores case, but finds "Li" in "Ali" too.
        'where[and][0][firstName][like]': first.trim(),
        'where[and][1][lastName][like]': last.trim(),
      },
      'failed',
    ).then(({ data }) => {
      if (!current) return
      const alike = data?.docs.filter(
        (one) => same(one.firstName, first) && same(one.lastName, last),
      )
      setFound(alike?.slice(0, 3) ?? [])
    })
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [asked, first, last])

  return (
    <div aria-live="polite" className="labkit-same-name">
      {asked &&
        found.map(({ displayInWebsite, id: foundId, name }) => (
          <p key={foundId}>
            <strong>{name}</strong>{' '}
            {displayInWebsite
              ? 'is already on the site.'
              : 'is already here as a co-author, with their papers.'}{' '}
            <Link
              href={`${config.routes.admin}/collections/team/${foundId}`}
              rel="noopener"
              target="_blank"
            >
              {displayInWebsite ? 'Open it' : 'Use that record'}
            </Link>
          </p>
        ))}
    </div>
  )
}
