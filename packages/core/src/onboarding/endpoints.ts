import type { Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest } from 'payload'

import type { ImportRun } from '../types'
import { MAX_BATCH_SIZE, queueImportRun } from '../ingestion/jobs/import-hydrate'
import { OrcidUnavailableError } from '../ingestion/orcid'
import { normalizeDoi } from '../ingestion/normalize'
import { type StagedCandidate, stageOrcidCandidates } from '../ingestion/staging'
import { checkRole } from '../utilities/checkRole'
import { fetchOrcidProfile, parseOrcidId } from './orcidProfile'
import {
  findRun,
  getOnboardingStatus,
  IMPORT_PAGE_RUN_VIA,
  ONBOARDING_RUN_VIA,
  runSummary,
  type RunVia,
} from './status'

const json = (body: unknown, status = 200) => Response.json(body, { status })

/**
 * Every wizard endpoint is admin-only: it writes Import Runs and runs jobs,
 * which only admins may do. Past this check the handlers act for the system,
 * so they pass `overrideAccess: true` explicitly (Payload 4's Local API
 * defaults it to false, `payload.jobs.*` included).
 */
const adminOnly =
  (handler: (req: PayloadRequest) => Promise<Response>) =>
  async (req: PayloadRequest): Promise<Response> => {
    if (!checkRole(['admin'], req.user as never)) return json({ error: 'Admins only.' }, 403)
    return handler(req)
  }

/** The wizard's import refuses once the Lab is set up; after that there is the Import page. */
const notSetUp = async (req: PayloadRequest): Promise<Response | null> =>
  (await getOnboardingStatus(req.payload)).needed
    ? null
    : json({ error: 'This Lab is already set up.' }, 409)

async function body(req: PayloadRequest): Promise<Record<string, unknown>> {
  await addDataAndFileToRequest(req)
  return (req.data ?? {}) as Record<string, unknown>
}

async function loadRun(req: PayloadRequest, id: unknown, via: RunVia): Promise<ImportRun | null> {
  if (typeof id !== 'string' || !id) return null
  const run = await req.payload
    .findByID({ collection: 'import-runs', id, depth: 0, overrideAccess: true })
    .catch(() => null)
  return run && (run.params as Record<string, unknown> | null)?.via === via ? run : null
}

const plainTitle = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Marks the works the Lab already has: by DOI, or by title for one that has no DOI to import by. */
async function markHere(
  req: PayloadRequest,
  candidates: StagedCandidate[],
): Promise<StagedCandidate[]> {
  const { docs } = await req.payload.find({
    collection: 'publications',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    select: { doi: true, title: true },
  })
  const dois = new Set(docs.flatMap(({ doi }) => (doi ? [normalizeDoi(doi)] : [])))
  const titles = new Set(docs.map(({ title }) => plainTitle(title)))
  return candidates.map((candidate) => {
    const others = (candidate.raw?.otherDois ?? []) as string[]
    const here = candidate.doi
      ? [candidate.doi, ...others].some((doi) => dois.has(normalizeDoi(doi)))
      : titles.has(plainTitle(candidate.title))
    return { ...candidate, here }
  })
}

/** Step 1: validate the PI's ORCID iD and read their public record. */
const orcidProfile: Endpoint = {
  path: '/labkit/onboarding/orcid',
  method: 'get',
  handler: adminOnly(async (req) => {
    const orcid = parseOrcidId(String(req.searchParams.get('id') ?? ''))
    if (!orcid) {
      return json(
        { error: 'That is not a valid ORCID iD. Check the digits and the last character.' },
        400,
      )
    }

    const [profile, existing] = await Promise.all([
      fetchOrcidProfile(orcid),
      // Exact ORCID only. The wizard never links a person by name.
      req.payload.find({
        collection: 'team',
        where: { orcid: { equals: orcid } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
    ])
    const member = existing.docs[0]
    return json({
      orcid,
      profile,
      teamMember: member ? { id: member.id, name: member.name ?? null } : null,
    })
  }),
}

interface ImportFrom {
  /** Where the three endpoints live. */
  path: string
  via: RunVia
  /** Says on the Import Run which page it came from. */
  from: string
  refuse?: (req: PayloadRequest) => Promise<Response | null>
}

/**
 * Staging. Fetches the ORCID works and stores them as a `staged` Import
 * Run, with no Candidate selected: an ORCID record covers the PI's whole career,
 * not the Lab's output, so the editor opts each work in. Storing the run is what
 * lets the selection survive a page reload.
 */
const stage = ({ from, path, refuse, via }: ImportFrom): Endpoint => ({
  path: `${path}/stage`,
  method: 'post',
  handler: adminOnly(async (req) => {
    const refused = await refuse?.(req)
    if (refused) return refused
    const orcid = parseOrcidId(String((await body(req)).orcid ?? ''))
    if (!orcid) return json({ error: 'That isn’t an ORCID iD. Check the digits.' }, 400)

    const current = await findRun(req.payload, via)
    // One import at a time: a running one is resumed, not duplicated.
    if (current?.status === 'running') return json(runSummary(current))

    let staged: Awaited<ReturnType<typeof stageOrcidCandidates>>
    try {
      staged = await stageOrcidCandidates(orcid)
    } catch (error) {
      // fetchOrcidWorks throws when ORCID can't be reached, rather than
      // passing off an outage as "no works". Any other error is a bug: rethrow.
      if (!(error instanceof OrcidUnavailableError)) throw error
      req.payload.logger.error({ err: error, msg: 'ORCID works fetch failed' })
      return json({ error: 'ORCID could not be reached. Try again in a minute.' }, 502)
    }
    const candidates = (await markHere(req, staged)).map((candidate) => ({
      ...candidate,
      selected: false,
    }))
    if (candidates.length === 0) {
      return json({ error: 'ORCID returned no works for this iD.' }, 404)
    }

    // Looked at before and never imported: the same run, with ORCID's list as it is now.
    const waiting = await findRun(req.payload, via, { orcid })
    if (waiting) {
      const updated = await req.payload.db.updateOne({
        collection: 'import-runs',
        where: { and: [{ id: { equals: waiting.id } }, { status: { equals: 'staged' } }] },
        data: { candidates },
      })
      const current = updated ?? (await loadRun(req, waiting.id, via))
      if (!current) return json({ error: 'Import Run not found.' }, 404)
      return json(runSummary(current))
    }

    const run = await req.payload.create({
      collection: 'import-runs',
      data: {
        label: `ORCID import (${from}): ${orcid}`,
        source: 'orcid',
        status: 'staged',
        params: { orcidId: orcid, via },
        candidates,
      },
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    return json(runSummary(run))
  }),
})

/**
 * Hands the selected Candidates to Hydration. Like the ORCID CLI, the
 * run keeps only the works the editor chose: the unselected rest of a career
 * would otherwise each become a Review Item. Only DOI Candidates can be
 * hydrated from ORCID, so only those are accepted.
 */
const start = ({ path, refuse, via }: ImportFrom): Endpoint => ({
  path: `${path}/start`,
  method: 'post',
  handler: adminOnly(async (req) => {
    const refused = await refuse?.(req)
    if (refused) return refused
    const data = await body(req)
    const run = await loadRun(req, data.runId, via)
    if (!run) return json({ error: 'Import Run not found.' }, 404)
    if (run.status !== 'staged') return json(runSummary(run))

    const keys = new Set(
      Array.isArray(data.keys) ? data.keys.filter((k) => typeof k === 'string') : [],
    )
    // Optional; absent means the job's default. Checked before the run is
    // claimed, so a bad value leaves it `staged`.
    const batchSize = data.batchSize ?? undefined
    if (
      batchSize !== undefined &&
      !(
        Number.isInteger(batchSize) &&
        (batchSize as number) >= 1 &&
        (batchSize as number) <= MAX_BATCH_SIZE
      )
    ) {
      return json({ error: `batchSize must be a whole number from 1 to ${MAX_BATCH_SIZE}.` }, 400)
    }

    const staged = runSummary(run).candidates
    const selected = staged
      .filter((candidate) => keys.has(candidate.key) && candidate.doi)
      .map((candidate) => ({ ...candidate, selected: true }))
    if (selected.length === 0) return json({ error: 'Select at least one work with a DOI.' }, 400)

    const since = Number(data.since)
    // Compare-and-set on `staged`, so a double click or a second tab can't
    // queue the same run twice.
    const claimed = await req.payload.db.updateOne({
      collection: 'import-runs',
      where: { and: [{ id: { equals: run.id } }, { status: { equals: 'staged' } }] },
      data: {
        status: 'running',
        candidates: selected,
        params: {
          ...(run.params as Record<string, unknown>),
          since: Number.isInteger(since) && since > 0 ? since : null,
          stagedCount: staged.length,
        },
        progress: {
          total: selected.length,
          processed: 0,
          created: 0,
          skippedExisting: 0,
          failed: 0,
        },
      },
    })
    if (!claimed) {
      const current = await loadRun(req, run.id, via)
      if (!current) return json({ error: 'Import Run not found.' }, 404)
      return json(runSummary(current))
    }

    try {
      await queueImportRun(req.payload, run.id, { batchSize: batchSize as number | undefined })
    } catch (error) {
      // No job was queued: put the run back so it isn't left `running` with nothing to run it.
      await req.payload.db.updateOne({
        collection: 'import-runs',
        where: { id: { equals: run.id } },
        data: { status: 'staged' },
      })
      throw error
    }
    const queued = await loadRun(req, run.id, via)
    if (!queued) return json({ error: 'Import Run not found.' }, 404)
    return json(runSummary(queued))
  }),
})

/**
 * Runs this Import Run's next queued job, then reports progress. The page calls
 * this in a loop while the run is `running`.
 *
 * Why the browser drives the queue: on Vercel there is no jobs cron, so
 * `jobs.autoRun` never fires, and a function lives about 300s. Each job
 * invocation hydrates one bounded batch, checkpoints after every Candidate, and
 * queues its own successor, so one call here is one batch inside one function.
 * A call that dies mid-batch loses at most a Candidate: Payload's processing
 * lease and the job's own watchdog job (due five minutes later) pick the run up
 * again on a later call. Closing the tab just pauses the run; reopening the
 * page resumes it.
 */
const tick = ({ path, via }: ImportFrom): Endpoint => ({
  path: `${path}/tick`,
  method: 'post',
  handler: adminOnly(async (req) => {
    const data = await body(req)
    const run = await loadRun(req, data.runId, via)
    if (!run) return json({ error: 'Import Run not found.' }, 404)

    if (run.status === 'running') {
      try {
        await req.payload.jobs.run({
          queue: 'imports',
          limit: 1,
          where: { 'input.runId': { equals: run.id } },
          overrideAccess: true,
          silent: true,
        })
      } catch (error) {
        // The job records a failure on the run itself (finalizeRun 'failed').
        req.payload.logger.error({ err: error, msg: 'Import batch failed' })
      }
    }

    const fresh = await loadRun(req, run.id, via)
    if (!fresh) return json({ error: 'Import Run not found.' }, 404)
    const openReviewItems =
      fresh.status === 'running'
        ? 0
        : (
            await req.payload.count({
              collection: 'review-items',
              where: { and: [{ run: { equals: run.id } }, { status: { equals: 'open' } }] },
              overrideAccess: true,
            })
          ).totalDocs
    return json({ ...runSummary(fresh), openReviewItems })
  }),
})

const importEndpoints = (from: ImportFrom) => [stage(from), start(from), tick(from)]

export const onboardingEndpoints: Endpoint[] = [
  orcidProfile,
  ...importEndpoints({
    path: '/labkit/onboarding/import',
    via: ONBOARDING_RUN_VIA,
    from: 'setup wizard',
    refuse: notSetUp,
  }),
  // The same import for a Lab that is set up (dashboard/ImportView.tsx).
  ...importEndpoints({ path: '/labkit/import', via: IMPORT_PAGE_RUN_VIA, from: 'import page' }),
]
