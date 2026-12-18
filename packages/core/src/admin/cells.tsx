'use client'
import type { DefaultCellComponentProps } from 'payload'
import { Pill } from '@payloadcms/ui'
import React from 'react'

import { type PersonRowData, usePeople } from './usePeople'
import './index.scss'

/** Nearly every record is shown, so only a hidden one is marked. */
export const VisibilityCell = ({ cellData }: DefaultCellComponentProps) =>
  cellData === false ? <Pill size="small">Hidden</Pill> : <span>Yes</span>

export const FeaturedCell = ({ cellData }: DefaultCellComponentProps) =>
  cellData ? (
    <Pill pillStyle="success" size="small">
      Home page
    </Pill>
  ) : null

/** Prints only as much of a date as was recorded. The other columns must include `datePrecision`. */
export function PreciseDateCell({ cellData, rowData }: DefaultCellComponentProps) {
  if (!cellData) return null
  const precision = rowData?.datePrecision
  return (
    <span>
      {new Date(String(cellData)).toLocaleDateString('en', {
        day: precision === 'day' ? 'numeric' : undefined,
        month: precision === 'day' || precision === 'month' ? 'short' : undefined,
        timeZone: 'UTC',
        year: 'numeric',
      })}
    </span>
  )
}

const SHOWN = 3

/** The people in an array of `personRow`s, by name instead of "4 Investigators". */
export function PeopleCell({ cellData, custom }: DefaultCellComponentProps & { custom: string }) {
  const rows = (Array.isArray(cellData) ? cellData : []) as PersonRowData[]
  const names = usePeople(rows.slice(0, SHOWN), custom).filter(Boolean)
  const more = rows.length - SHOWN
  return (
    <span>
      {names.join(', ')}
      {names.length > 0 && more > 0 && ` and ${more} more`}
    </span>
  )
}
