'use client'
import { Link, usePathname } from '@payloadcms/ui'
import React from 'react'

/**
 * A sidebar link to one of the dashboard's own pages. Uses Payload's own nav classes, so it
 * looks like the links below it; its icon comes from dashboard/nav-icons.scss.
 */
export function NavLink(props: {
  children?: React.ReactNode
  href: string
  id: string
  label: string
}) {
  const isActive = usePathname() === props.href

  return (
    <Link
      aria-current={isActive ? 'page' : undefined}
      className={`nav__link${isActive ? ' nav__link--selected' : ''}`}
      href={props.href}
      id={`nav-${props.id}`}
      prefetch={false}
    >
      <span className="nav__link-label">{props.label}</span>
      {props.children}
    </Link>
  )
}
