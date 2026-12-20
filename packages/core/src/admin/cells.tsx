'use client'
import type { DefaultCellComponentProps } from 'payload'
import { Pill } from '@payloadcms/ui'
import React from 'react'

import { formatPreciseDate } from '../utilities/preciseDate'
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

/** The role's name, which populateRoleLabel adds, instead of its key. */
export const RoleCell = ({ cellData, rowData }: DefaultCellComponentProps) => (
  <span>{rowData?.roleLabel ?? cellData}</span>
)

/** Prints only as much of a date as was recorded. Its collection needs `selectDatePrecision`. */
export function PreciseDateCell({ cellData, rowData }: DefaultCellComponentProps) {
  if (!cellData) return null
  return <span>{formatPreciseDate(String(cellData), rowData?.datePrecision)}</span>
}

const SHOWN = 3

/** The people in an array of `personRow`s, by name instead of "4 Investigators". */
export function PeopleCell({ cellData, custom }: DefaultCellComponentProps & { custom: string }) {
  const rows = (Array.isArray(cellData) ? cellData : []) as PersonRowData[]
  const names = usePeople(rows.slice(0, SHOWN), custom).flatMap(({ name }) => name || [])
  const more = rows.length - SHOWN
  return (
    <span>
      {names.join(', ')}
      {names.length > 0 && more > 0 && ` and ${more} more`}
    </span>
  )
}
