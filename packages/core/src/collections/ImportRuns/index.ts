import type { CollectionConfig } from 'payload'

import { isAdmin } from '../../access/isAdmin'

/**
 * ImportRuns - immutable history of ingestion pipeline runs (dashboard + CLI).
 * A run is staged (candidate snapshot), then run (job processes candidates),
 * then completed/failed/cancelled. See docs/product/ROADMAP.md ingestion section.
 */
const ImportRuns: CollectionConfig = {
  slug: 'import-runs',
  labels: {
    singular: 'Import Run',
    plural: 'Import Runs',
  },
  defaultSort: '-createdAt',
  admin: {
    group: 'Admin',
    useAsTitle: 'label',
    defaultColumns: ['label', 'status', 'progress.created', 'progress.failed', 'createdAt'],
    description: 'What each import brought in. A log: nothing here needs editing.',
  },
  access: {
    // Importers write these past access control. Nobody types one in.
    create: () => false,
    delete: isAdmin,
    read: isAdmin,
    update: isAdmin,
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'ORCID', value: 'orcid' },
        { label: 'BibTeX', value: 'bibtex' },
        { label: 'Citation paste', value: 'citations' },
        { label: 'DOI quick-add', value: 'doi' },
        { label: 'CLI', value: 'cli' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'staged',
      index: true,
      options: [
        { label: 'Staged', value: 'staged' },
        { label: 'Running', value: 'running' },
        { label: 'Completed', value: 'completed' },
        { label: 'Failed', value: 'failed' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
    },
    {
      name: 'progress',
      type: 'group',
      admin: { hideGutter: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'total', label: 'Found', type: 'number', defaultValue: 0 },
            { name: 'processed', label: 'Checked', type: 'number', defaultValue: 0 },
            { name: 'created', label: 'Added', type: 'number', defaultValue: 0 },
            { name: 'skippedExisting', label: 'Already here', type: 'number', defaultValue: 0 },
            { name: 'failed', label: 'Failed', type: 'number', defaultValue: 0 },
          ],
        },
      ],
    },
    {
      name: 'error',
      type: 'text',
      admin: { condition: (data) => Boolean(data?.error) },
    },
    {
      type: 'collapsible',
      label: 'Technical details',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'params',
          type: 'json',
          admin: { description: 'What the import was started with, e.g. {orcid} or {doi}.' },
        },
        {
          name: 'rawInput',
          type: 'textarea',
          admin: { description: 'The BibTeX or citations that were pasted in.' },
        },
        {
          name: 'candidates',
          type: 'json',
          admin: { description: '[{key, title, year, doi?, note?, selected, status}]' },
        },
        {
          name: 'reportSummary',
          type: 'json',
          admin: { description: 'ImportReport.toJSON(), once finished.' },
        },
      ],
    },
    {
      // Lease lock for the import-hydrate job — prevents two queued jobs from
      // processing the same run concurrently (duplicate queue entries, manual
      // requeues, overlapping cron ticks). Claimed via a conditional
      // db.updateOne compare-and-swap; the holder refreshes heartbeatAt on
      // every candidate checkpoint, and a lease whose heartbeat has gone
      // stale can be taken over (the holding worker died mid-batch).
      name: 'lock',
      type: 'group',
      admin: { hidden: true },
      fields: [
        { name: 'token', type: 'text' },
        { name: 'heartbeatAt', type: 'date' },
      ],
    },
    {
      name: 'startedAt',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'finishedAt',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
  versions: false,
  authorship: false,
}

export default ImportRuns
