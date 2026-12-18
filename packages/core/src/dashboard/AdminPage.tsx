import type { AdminViewServerProps } from 'payload'
import { DefaultTemplate } from '@payloadcms/ui/rsc'
import { redirect } from 'next/navigation'
import React from 'react'

/**
 * A page of the dashboard's own. A custom root view gets no template, so this adds Payload's
 * nav and header, and sends a signed-out visitor to log in first.
 */
export function AdminPage({
  children,
  initPageResult: { locale, permissions, req, visibleEntities },
  params,
  path,
  searchParams,
}: AdminViewServerProps & { children: React.ReactNode; path: string }) {
  const { payload, user } = req
  const adminRoute = payload.config.routes.admin
  if (!user) redirect(`${adminRoute}/login?redirect=${encodeURIComponent(adminRoute + path)}`)

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      viewActions={payload.config.admin.components?.actions}
      visibleEntities={visibleEntities}
    >
      <div className="labkit-page">{children}</div>
    </DefaultTemplate>
  )
}
