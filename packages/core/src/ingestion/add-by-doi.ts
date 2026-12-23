import type { Payload } from 'payload'

import { normalizeDoi } from './normalize'
import { extractDois } from './doi'
import { hydratePublicationFromDoi, loadPublicationIndexes } from './publications'
import { ImportReport } from './report'
import { finalizeRun, persistRunProgress } from './run-persistence'

export type AddByDoiResult =
  | { status: 'created' | 'exists'; id: string }
  | { status: 'invalid' | 'not-found' }

/**
 * Adds one Publication from a pasted DOI (or a link holding one), through the same
 * Hydration as a bulk import. It is recorded as an Import Run, so anything uncertain about
 * it becomes a Review Item. The new record starts hidden: the editor checks it first.
 */
export async function addPublicationByDoi(payload: Payload, text: string): Promise<AddByDoiResult> {
  const [found] = extractDois(text)
  if (!found) return { status: 'invalid' }
  const doi = normalizeDoi(found)

  const existing = await payload.find({
    collection: 'publications',
    where: { doi: { equals: doi } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs[0]) return { status: 'exists', id: existing.docs[0].id }

  const run = await payload.create({
    collection: 'import-runs',
    data: {
      label: `DOI quick-add: ${doi}`,
      source: 'doi',
      status: 'running',
      params: { doi },
      startedAt: new Date().toISOString(),
    },
    overrideAccess: true,
  })
  const report = new ImportReport()
  try {
    const indexes = await loadPublicationIndexes(payload)
    const result = await hydratePublicationFromDoi(
      payload,
      report,
      doi,
      indexes,
      false,
      `DOI quick-add: ${doi}`,
      { displayInWebsite: false },
    )
    const created = result?.action === 'created'
    await persistRunProgress(payload, run.id, {
      total: 1,
      processed: 1,
      created: created ? 1 : 0,
      skippedExisting: result?.action === 'skipped-existing' ? 1 : 0,
      failed: result ? 0 : 1,
    })
    await finalizeRun(payload, run.id, report, 'completed')
    if (!result) return { status: 'not-found' }
    return result.action === 'skipped-existing'
      ? { status: 'exists', id: result.id }
      : { status: 'created', id: result.id }
  } catch (error) {
    await finalizeRun(payload, run.id, report, 'failed', String(error))
    throw error
  }
}
