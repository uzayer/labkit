import type { Where } from 'payload'

export interface ListTab {
  label: string
  /** Omitted for the tab that shows everything. */
  where?: Where[]
  /** The tab a list opens on, when that isn't everything. */
  isDefault?: boolean
}

/** Quick filters above a list, each with its count. Use as `beforeListTable`. */
export const listTabs = (tabs: ListTab[]) => [
  { path: '@labkit/core/rsc#ListTabs', serverProps: { tabs } },
]
