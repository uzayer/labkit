'use client'
import type { Where } from 'payload'
import { Button, useListDrawerContext, useListQuery } from '@payloadcms/ui'
import React, { useEffect, useRef } from 'react'

interface CountedTab {
  count: number
  isDefault?: boolean
  label: string
  where: Where[]
}

/** The conditions in a filter, whatever and/or nesting the URL or filter builder gave it. */
const conditions = (where: unknown): string[] =>
  Object.entries((where ?? {}) as Record<string, unknown>)
    .flatMap(([key, value]) =>
      key === 'and' || key === 'or'
        ? Object.values((value ?? []) as Where[]).flatMap(conditions)
        : Object.entries((value ?? {}) as object).map(([op, v]) => `${key} ${op} ${v}`),
    )
    .sort()

const same = (a: unknown, b: unknown) => conditions(a).join('&') === conditions(b).join('&')

export function ListTabsClient({ tabs }: { tabs: CountedTab[] }) {
  const { handleWhereChange, query } = useListQuery()
  const { isInDrawer } = useListDrawerContext()
  const opening = tabs.find(({ isDefault }) => isDefault)
  const unfiltered = conditions(query.where).length === 0
  const settled = useRef(false)

  // Picking someone in a drawer needs the whole list, so only the page itself opens filtered.
  // Deferred, because the list's provider resets its query in its own first effect.
  useEffect(() => {
    if (settled.current) return
    const timer = setTimeout(() => {
      settled.current = true
      if (opening && unfiltered && !query.search && !isInDrawer) {
        void handleWhereChange?.({ or: [{ and: opening.where }] })
      }
    })
    return () => clearTimeout(timer)
  }, [handleWhereChange, isInDrawer, opening, query.search, unfiltered])

  if (tabs.length < 2) return null
  return (
    <div className="labkit-list-tabs" role="group" aria-label="Filter records">
      {tabs.map(({ count, label, where }) => {
        const active = same({ and: where }, query.where)
        return (
          <Button
            aria-pressed={active}
            buttonStyle={active ? 'pill' : 'ghost'}
            key={label}
            margin={false}
            onClick={() => void handleWhereChange?.(where.length ? { or: [{ and: where }] } : {})}
          >
            {label}
            <small>{count}</small>
          </Button>
        )
      })}
    </div>
  )
}
