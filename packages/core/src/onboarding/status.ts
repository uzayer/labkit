import type { Payload } from 'payload'

import type { ImportRun } from '../types'
import type { StagedCandidate } from '../ingestion/staging'

/**
 * `params.via` on an Import Run: which page started it. Only the wizard's own marks a Lab as
 * mid-setup (getOnboardingStatus).
 */
export const ONBOARDING_RUN_VIA = 'onboarding'
export const IMPORT_PAGE_RUN_VIA = 'import-page'
export type RunVia = typeof ONBOARDING_RUN_VIA | typeof IMPORT_PAGE_RUN_VIA

/** The admin path of the wizard view, relative to the admin route. */
export const ONBOARDING_PATH = '/onboarding'

interface LabInfoState {
  name?: string | null
  email?: string | null
  about?: unknown
  onboardingCompleted?: boolean | null
}

export async function readLabInfo(payload: Payload): Promise<LabInfoState> {
  return (await payload.findGlobal({
    slug: 'lab-info',
    depth: 0,
    overrideAccess: true,
  })) as LabInfoState
}

/**
 * The newest Import Run that page started, if any. With `staged`, the newest still waiting
 * for someone to choose among that person's works.
 */
export async function findRun(
  payload: Payload,
  via: RunVia,
  staged?: { orcid: string },
): Promise<ImportRun | null> {
  const { docs } = await payload.find({
    collection: 'import-runs',
    where: {
      and: [
        { 'params.via': { equals: via } },
        ...(staged
          ? [{ 'params.orcidId': { equals: staged.orcid } }, { status: { equals: 'staged' } }]
          : []),
      ],
    },
    sort: '-createdAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

const count = async (payload: Payload, collection: 'publications') =>
  (await payload.count({ collection, overrideAccess: true })).totalDocs

export interface OnboardingStatus {
  /** The wizard hasn't been finished. */
  needed: boolean
  /** Nothing has been set up yet, so the dashboard sends the editor straight to the wizard. */
  pristine: boolean
  completed: boolean
}

/**
 * Whether this Lab still needs the wizard. A Lab that already has a name and
 * Publications was set up some other way (DIAL was onboarded by hand before the
 * wizard existed, and its `onboardingCompleted` is false), so it never gets the
 * wizard. Once the wizard has started an Import Run, though, the new Lab has a
 * name and Publications too; the run marks it as mid-wizard until Done.
 */
export async function getOnboardingStatus(payload: Payload): Promise<OnboardingStatus> {
  const labInfo = await readLabInfo(payload)
  if (labInfo.onboardingCompleted) return { needed: false, pristine: false, completed: true }

  const [publications, run] = await Promise.all([
    count(payload, 'publications'),
    findRun(payload, ONBOARDING_RUN_VIA),
  ])
  const hasName = Boolean(labInfo.name?.trim())
  const setUpElsewhere = hasName && publications > 0 && !run
  return {
    needed: !setUpElsewhere,
    pristine: !hasName && publications === 0 && !run,
    completed: false,
  }
}

/** What the wizard shows of a run: enough to render progress and the Candidates. */
export function runSummary(run: ImportRun) {
  const params = (run.params ?? {}) as Record<string, unknown>
  return {
    id: run.id,
    status: run.status,
    orcidId: typeof params.orcidId === 'string' ? params.orcidId : null,
    candidates: Array.isArray(run.candidates) ? (run.candidates as StagedCandidate[]) : [],
    progress: run.progress ?? null,
    error: run.error ?? null,
  }
}
