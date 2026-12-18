import type { BeforeListTableServerProps, Where } from 'payload'
import React from 'react'

import type { ListTab } from './tabs'
import { ListTabsClient } from './ListTabsClient'
import './index.scss'

// Matches every record. The address needs some filter, or the list opens on its default tab.
const EVERYTHING: Where[] = [{ id: { exists: true } }]

export async function ListTabs({
  collectionConfig,
  payload,
  tabs,
  user,
}: BeforeListTableServerProps & { tabs: ListTab[] }) {
  const hasDefault = tabs.some(({ isDefault }) => isDefault)
  const counted = await Promise.all(
    tabs.map(async ({ isDefault, label, where }) => ({
      count: (
        await payload.count({
          collection: collectionConfig.slug,
          overrideAccess: false,
          user,
          where: where && { and: where },
        })
      ).totalDocs,
      isDefault,
      label,
      where: where ?? (hasDefault ? EVERYTHING : []),
    })),
  )
  // An empty filter is a dead end, so only tabs that lead somewhere are offered.
  return <ListTabsClient tabs={counted.filter(({ count, where }) => count > 0 || !where.length)} />
}
