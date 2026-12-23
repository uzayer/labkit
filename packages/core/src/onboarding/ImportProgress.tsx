'use client'
import { Banner, Button, TextInput, toast } from '@payloadcms/ui'
import React, { useEffect, useMemo, useState } from 'react'

import type { StagedCandidate } from '../ingestion/staging'
import './index.scss'

export interface RunState {
  id: string
  status: 'staged' | 'running' | 'completed' | 'failed' | 'cancelled' | null | undefined
  orcidId: string | null
  candidates: StagedCandidate[]
  progress: {
    total?: number | null
    processed?: number | null
    created?: number | null
    skippedExisting?: number | null
    failed?: number | null
  } | null
  error: string | null
  openReviewItems?: number
}

class RequestError extends Error {}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers:
      init?.body instanceof FormData
        ? init.headers
        : { 'Content-Type': 'application/json', ...init?.headers },
  })
  const data = (await response.json().catch(() => ({}))) as {
    error?: string
    errors?: Array<{ message?: string }>
  }
  if (!response.ok) {
    throw new RequestError(
      data.error ?? data.errors?.[0]?.message ?? `Request failed (${response.status})`,
    )
  }
  return data as T
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="labkit-onboarding__actions">{children}</div>
}

/**
 * One Import Run on screen: choosing its works, watching it import them, and what came of it.
 * Shared by the setup wizard and the Import page, which each have their own `endpoints`.
 */
export function ImportProgress({
  adminRoute,
  after,
  api,
  endpoints,
  onBack,
  onRun,
  run: current,
}: {
  adminRoute: string
  /** The buttons once it is over. */
  after: React.ReactNode
  api: (path: string) => string
  endpoints: string
  onBack: () => void
  onRun: (run: RunState) => void
  run: RunState
}) {
  const [busy, setBusy] = useState(false)
  const [since, setSince] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [stalled, setStalled] = useState(false)

  const orcid = current.orcidId
  const fresh = useMemo(() => current.candidates.filter(({ here }) => !here), [current])
  const here = current.candidates.length - fresh.length
  const sinceYear = Number.parseInt(since, 10)
  const visible = useMemo(
    () =>
      (current.status === 'staged' ? fresh : []).filter(
        // Undated works stay visible: there's nothing to judge them by (as in the CLI).
        (candidate) =>
          !Number.isFinite(sinceYear) || !candidate.year || candidate.year >= sinceYear,
      ),
    [current, fresh, sinceYear],
  )
  const chosen = visible.filter((candidate) => selected.has(candidate.key))

  const stage = async () => {
    setBusy(true)
    try {
      onRun(
        await request<RunState>(api(`${endpoints}/stage`), {
          method: 'POST',
          body: JSON.stringify({ orcid }),
        }),
      )
      setSelected(new Set())
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const start = async () => {
    setBusy(true)
    try {
      onRun(
        await request<RunState>(api(`${endpoints}/start`), {
          method: 'POST',
          body: JSON.stringify({
            runId: current.id,
            keys: chosen.map((candidate) => candidate.key),
            since: Number.isFinite(sinceYear) ? sinceYear : null,
            // Each tick runs one batch inside one serverless function (about
            // 300s on Vercel); 5 Candidates leaves room for slow sources.
            batchSize: 5,
          }),
        }),
      )
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Drive the queue while the run is running, one batch per request. Also
  // resumes a run that was in progress when the page was reloaded.
  const runId = current.id
  const running = current.status === 'running'
  useEffect(() => {
    if (!running || !runId) return
    // Per-effect flag + AbortController: a remount or stop cancels both the loop
    // and any in-flight tick request cleanly.
    let cancelled = false
    const controller = new AbortController()
    void (async () => {
      let lastProcessed = -1
      let lastChange = Date.now()
      while (!cancelled) {
        try {
          const next = await request<RunState>(api(`${endpoints}/tick`), {
            method: 'POST',
            body: JSON.stringify({ runId }),
            signal: controller.signal,
          })
          if (cancelled) break
          onRun(next)
          if (next.status !== 'running') break
          const processedNow = next.progress?.processed ?? 0
          if (processedNow !== lastProcessed) {
            lastProcessed = processedNow
            lastChange = Date.now()
          }
        } catch {
          if (cancelled) break
          // A timed-out or dropped request: the run checkpoints per Candidate, so just retry.
        }
        if (cancelled) break
        // A batch that died is picked up by its watchdog job about five minutes
        // later, so only call it stalled after longer than a normal batch takes.
        setStalled(Date.now() - lastChange > 2 * 60_000)
        await sleep(1500)
      }
    })()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [api, endpoints, onRun, runId, running])

  const progress = current.progress
  const total = progress?.total ?? 0
  const processed = progress?.processed ?? 0
  const reviewHref = `${adminRoute}/collections/review-items?where[and][0][run][equals]=${encodeURIComponent(current.id)}&where[and][1][status][equals]=open`

  return (
    <>
      {current.status === 'staged' && !fresh.length && (
        <>
          <p>Nothing new: the lab already has everything ORCID lists ({here}).</p>
          <Actions>
            <Button buttonStyle="secondary" onClick={onBack}>
              Back
            </Button>
          </Actions>
        </>
      )}

      {current.status === 'staged' && fresh.length > 0 && (
        <>
          <div className="labkit-onboarding__inline">
            <TextInput
              path="since"
              label="Since year"
              placeholder="e.g. 2017"
              value={since}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setSince(event.target.value)
              }
            />
            <span>
              {visible.length} of {fresh.length} works shown · {chosen.length} selected
              {here > 0 && ` · ${here} already here`}
            </span>
            <Button
              buttonStyle="secondary"
              onClick={() =>
                setSelected(new Set(visible.filter((c) => c.doi).map((candidate) => candidate.key)))
              }
            >
              Select all shown
            </Button>
            <Button buttonStyle="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
          <table className="labkit-onboarding__table">
            <thead>
              <tr>
                <th aria-label="Import" />
                <th>Year</th>
                <th>Title</th>
                <th>DOI</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((candidate) => (
                <tr key={candidate.key} className={candidate.doi ? undefined : 'is-disabled'}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Import ${candidate.title}`}
                      disabled={!candidate.doi}
                      checked={selected.has(candidate.key)}
                      onChange={(event) => {
                        const next = new Set(selected)
                        if (event.target.checked) next.add(candidate.key)
                        else next.delete(candidate.key)
                        setSelected(next)
                      }}
                    />
                  </td>
                  <td>{candidate.year ?? '—'}</td>
                  <td>{candidate.title}</td>
                  <td>
                    {candidate.doi ?? <small>No DOI: add it by hand or by BibTeX later</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Actions>
            <Button buttonStyle="secondary" onClick={onBack}>
              Back
            </Button>
            <Button disabled={busy || chosen.length === 0} onClick={start}>
              Import {chosen.length} {chosen.length === 1 ? 'work' : 'works'}
            </Button>
          </Actions>
        </>
      )}

      {current.status === 'running' && (
        <div className="labkit-onboarding__progress" aria-live="polite">
          <progress max={Math.max(total, 1)} value={processed} />
          <p>
            Imported {processed} of {total}. This takes a few seconds per work. You can leave this
            page; the import picks up again when you come back.
          </p>
          {stalled && (
            <Banner type="warning">
              No progress for a while. If a batch stopped, LabKit picks the import up again within
              about five minutes; keep this page open.
            </Banner>
          )}
        </div>
      )}

      {(current.status === 'completed' || current.status === 'failed') && (
        <>
          <Banner type={current.status === 'completed' ? 'success' : 'danger'}>
            {current.status === 'completed'
              ? `Import finished: ${progress?.created ?? 0} created, ${progress?.skippedExisting ?? 0} already there, ${progress?.failed ?? 0} need a look.`
              : `The import stopped: ${current.error ?? 'unknown error'}`}
          </Banner>
          <ul className="labkit-onboarding__links">
            <li>
              <a href={`${adminRoute}/collections/publications`}>See the Publications</a>
            </li>
            <li>
              <a href={`${adminRoute}/collections/import-runs/${current.id}`}>See the Import Run</a>
            </li>
            {(current.openReviewItems ?? 0) > 0 && (
              <li>
                <a href={reviewHref}>
                  {current.openReviewItems} open Review{' '}
                  {current.openReviewItems === 1 ? 'Item' : 'Items'} from this import
                </a>
              </li>
            )}
          </ul>
          <Actions>
            {current.status === 'failed' && (
              <Button buttonStyle="secondary" disabled={busy} onClick={stage}>
                Start again
              </Button>
            )}
            {after}
          </Actions>
        </>
      )}
    </>
  )
}
