import {
  createPayloadRequest,
  type Payload,
  type PayloadRequest,
  type SanitizedPermissions,
} from 'payload'
import React, { Suspense } from 'react'

import { getAttentionItems } from '../dashboard/attention'
import { CONNECT_PATH, IMPORT_PATH, TO_DO_PATH } from '../dashboard/paths'
import { checkRole } from '../utilities/checkRole'
import { NavLink } from './NavLink'

interface Props {
  payload: Payload
  permissions?: SanitizedPermissions
  user?: PayloadRequest['user']
}

/** The dashboard's own pages, above the links to collections that Payload draws. */
export function NavLinks(props: Props) {
  const { payload, user } = props
  const admin = payload.config.routes.admin

  return (
    <div className="labkit-nav">
      <NavLink href={admin} id="dashboard" label="Dashboard" />
      <NavLink href={admin + TO_DO_PATH} id="to-do" label="To do">
        {/* The count takes several queries, and no page should wait for it. */}
        <Suspense>
          <ToDoCount {...props} />
        </Suspense>
      </NavLink>
      <NavLink href={admin + CONNECT_PATH} id="connect" label="Connect your agent" />
      {checkRole(['admin'], user as never) && (
        <NavLink href={admin + IMPORT_PATH} id="import" label="Import from ORCID" />
      )}
    </div>
  )
}

async function ToDoCount({ payload, permissions, user }: Props) {
  if (!user) return null
  const req = await createPayloadRequest({ payload, user })
  const { length } = await getAttentionItems(req, permissions)
  return (
    length > 0 && (
      <small>
        {length}
        <span className="sr-only"> {length === 1 ? 'item' : 'items'} to do</span>
      </small>
    )
  )
}
