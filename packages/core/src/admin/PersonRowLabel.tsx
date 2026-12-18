'use client'
import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

import { type PersonRowData, usePeople } from './usePeople'

const ROLES: Record<string, string> = {
  pi: 'PI',
  'co-pi': 'Co-PI',
  collaborator: 'Collaborator',
  supported: 'Supported',
}

export function PersonRowLabel({ custom }: { custom: string }) {
  const { data, rowNumber } = useRowLabel<PersonRowData & { role?: string }>()
  const [{ name }] = usePeople([data], custom)
  const role = data?.role && ROLES[data.role]

  return (
    <span className="labkit-row-label">
      <span>{(rowNumber ?? 0) + 1}</span>
      {name || 'No one chosen yet'}
      {name && !data?.teamMember && <small>Outside the lab</small>}
      {role && <small>{role}</small>}
    </span>
  )
}
