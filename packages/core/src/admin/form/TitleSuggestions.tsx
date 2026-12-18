'use client'
import { useField, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { useApi } from '../QuickStart'
import './form.scss'

const SHOWN = 3

/** The job titles this Lab already gives people in the same role, most used first. */
export function TitleSuggestions() {
  const { find } = useApi()
  const role = useFormFields(([fields]) => fields.role?.value as string | undefined)
  const { disabled, setValue, value } = useField<string>({ path: 'title' })
  const [titles, setTitles] = useState<{ list: string[]; role?: string }>({ list: [] })

  useEffect(() => {
    if (!role) return
    let current = true
    void find<{ title?: string }>(
      'team',
      {
        limit: '200',
        'select[title]': 'true',
        'where[and][0][role][equals]': role,
        'where[and][1][displayInWebsite][equals]': 'true',
      },
      'failed',
    ).then(({ data }) => {
      const uses = new Map<string, number>()
      for (const { title } of data?.docs ?? [])
        if (title) uses.set(title, (uses.get(title) ?? 0) + 1)
      const list = [...uses].sort((a, b) => b[1] - a[1]).map(([title]) => title)
      // A long title belongs to one person.
      if (current)
        setTitles({ role, list: list.filter((title) => title.length <= 60).slice(0, SHOWN) })
    })
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [role])

  if (value || disabled || titles.role !== role || !titles.list.length) return null
  return (
    <p className="labkit-tip">
      Used for this role:
      {titles.list.map((title) => (
        <button className="labkit-link" key={title} onClick={() => setValue(title)} type="button">
          {title}
        </button>
      ))}
    </p>
  )
}
