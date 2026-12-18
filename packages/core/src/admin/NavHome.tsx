'use client'
import { Link, useConfig, usePathname } from '@payloadcms/ui'
import React from 'react'

/**
 * The sidebar's link back to the dashboard, which Payload only offers in the breadcrumb.
 * Uses Payload's own nav classes, so it looks like the links below it; its icon comes from
 * dashboard/nav-icons.scss.
 */
export function NavHome() {
  const { config } = useConfig()
  const adminRoute = config.routes.admin
  const isActive = usePathname() === adminRoute

  return (
    <div className="labkit-nav-home">
      <Link
        aria-current={isActive ? 'page' : undefined}
        className={`nav__link${isActive ? ' nav__link--selected' : ''}`}
        href={adminRoute}
        id="nav-home"
        prefetch={false}
      >
        <span className="nav__link-label">Home</span>
      </Link>
    </div>
  )
}
