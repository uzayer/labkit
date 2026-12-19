'use client'
import { Button, useConfig, useEditDepth, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useId } from 'react'

import './index.scss'

export type QuickStartMessage = {
  error?: boolean
  text: string
  link?: { href: string; text: string }
}

type QuickStartProps = {
  action: string
  busy: boolean
  busyAction: string
  /** The one control. Name it with `aria-label`, since the heading is the visible question. */
  children: React.ReactNode
  disabled: boolean
  hint: string
  message?: QuickStartMessage | null
  onSubmit: () => void
  /** Anything the answer needs, like papers to choose from. */
  results?: React.ReactNode
  title: string
}

/** The box at the top of a new record: one question whose answer fills in the form below. */
export function QuickStart({
  action,
  busy,
  busyAction,
  children,
  disabled,
  hint,
  message,
  onSubmit,
  results,
  title,
}: QuickStartProps) {
  const headingId = useId()
  const off = busy || disabled

  return (
    <section aria-labelledby={headingId} className="labkit-quick-start">
      <h3 id={headingId}>{title}</h3>
      <p>{hint}</p>
      <div
        className="labkit-quick-start__row"
        onKeyDown={(event) => {
          // Enter would otherwise save the form around this box. A select has already
          // used it if its menu is open.
          if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return
          if (event.defaultPrevented || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (!off) onSubmit()
        }}
      >
        <div className="labkit-quick-start__control">{children}</div>
        <Button disabled={off} margin={false} onClick={onSubmit} size="large">
          {busy ? busyAction : action}
        </Button>
      </div>
      {/* Always present, so a screen reader announces what changes inside it. */}
      <div aria-live="polite">
        {message && (
          <p className={message.error ? 'labkit-quick-start__error' : undefined}>
            {message.text}
            {message.link && (
              <>
                {' '}
                <a href={message.link.href} rel="noopener" target="_blank">
                  {message.link.text}
                </a>
              </>
            )}
          </p>
        )}
      </div>
      {results}
    </section>
  )
}

/**
 * Goes to a record that is already here. With something typed in the form, or in a drawer
 * over another record, leaving would lose work, so that gets a link instead.
 */
export function useOpenRecord() {
  const { config } = useConfig()
  const router = useRouter()
  const inDrawer = useEditDepth() > 1
  const modified = useFormModified()

  return (collection: string, id: string, text: string): QuickStartMessage => {
    const href = `${config.routes.admin}/collections/${collection}/${id}`
    if (inDrawer || modified) return { text, link: { href, text: 'Open it in a new tab' } }
    router.push(href)
    return { text }
  }
}

export type ApiResult<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

/** Calls Payload's API. Never throws: a failure is a sentence to show the editor. */
export function useApi() {
  const { config } = useConfig()
  const base = `${config.serverURL}${config.routes.api}`

  const request = async <T,>(path: string, init: RequestInit, failed: string) => {
    try {
      const response = await fetch(`${base}${path}`, { ...init, credentials: 'include' })
      const body = (await response.json()) as T & { error?: string }
      return (response.ok ? { data: body } : { error: body.error ?? failed }) as ApiResult<T>
    } catch {
      return { error: failed } as ApiResult<T>
    }
  }

  return {
    post: <T,>(path: string, body: Record<string, unknown>, failed: string) =>
      request<T>(
        path,
        {
          method: 'POST',
          body: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json' },
        },
        failed,
      ),
    /** A read sent as a POST, because a list of IDs can outgrow a URL. */
    find: <T,>(collection: string, query: Record<string, string>, failed: string) =>
      request<{ docs: T[] }>(
        `/${collection}`,
        {
          method: 'POST',
          body: new URLSearchParams({ depth: '0', ...query }).toString(),
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Payload-HTTP-Method-Override': 'GET',
          },
        },
        failed,
      ),
  }
}
