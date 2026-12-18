import type { AdminViewServerProps } from 'payload'
import { redirect } from 'next/navigation'
import React from 'react'

import {
  findRun,
  getOnboardingStatus,
  IMPORT_PAGE_RUN_VIA,
  ONBOARDING_PATH,
  runSummary,
} from '../onboarding/status'
import { checkRole } from '../utilities/checkRole'
import { AdminPage } from './AdminPage'
import { Import } from './Import'
import { IMPORT_PATH } from './paths'
import './pages.scss'

/** Importing papers from ORCID once the Lab is set up: a new member's, or the year's new ones. */
export async function ImportView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  const { payload, user } = req
  const adminRoute = payload.config.routes.admin

  if (user) {
    if (!checkRole(['admin'], user as never)) redirect(adminRoute)
    // Until then the wizard has its own import.
    if ((await getOnboardingStatus(payload)).needed) redirect(adminRoute + ONBOARDING_PATH)
  }
  const [people, run] = user
    ? await Promise.all([
        payload.find({
          collection: 'team',
          depth: 0,
          overrideAccess: false,
          pagination: false,
          req,
          select: { name: true, orcid: true },
          sort: 'name',
          where: { and: [{ displayInWebsite: { equals: true } }, { orcid: { exists: true } }] },
        }),
        findRun(payload, IMPORT_PAGE_RUN_VIA),
      ])
    : []

  return (
    <AdminPage {...props} path={IMPORT_PATH}>
      <Import
        people={(people?.docs ?? []).flatMap(({ name, orcid }) =>
          orcid ? [{ name: name ?? orcid, orcid }] : [],
        )}
        // Only one still going is worth coming back to.
        running={run?.status === 'running' ? runSummary(run) : null}
      />
    </AdminPage>
  )
}
