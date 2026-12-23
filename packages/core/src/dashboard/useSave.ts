'use client'
import { useConfig } from '@payloadcms/ui'

type ErrorBody = {
  errors?: { message?: string; data?: { errors?: { message?: string; path?: string }[] } }[]
}

/** Changes a record through Payload's API, as this person. A failure throws a sentence to show. */
export function useSave() {
  const { config } = useConfig()

  return async (method: 'DELETE' | 'PATCH' | 'POST', path: string, body?: FormData | object) => {
    const isForm = body instanceof FormData
    const separator = path.includes('?') ? '&' : '?'
    const response = await fetch(
      `${config.serverURL}${config.routes.api}${path}${separator}depth=0`,
      {
        method,
        body: isForm || !body ? body : JSON.stringify(body),
        credentials: 'include',
        headers: isForm ? undefined : { 'Content-Type': 'application/json' },
      },
    ).catch(() => null)
    const result = (await response?.json().catch(() => null)) as
      | (ErrorBody & { doc?: { id: string } })
      | null
    if (response?.ok) return result?.doc?.id ?? ''
    // Vercel's own answer, so there is no message in it.
    if (response?.status === 413) throw new Error('That file is too big. Keep it under 4.5 MB.')
    const error = result?.errors?.[0]
    throw new Error(
      error?.data?.errors?.[0]?.message ??
        error?.message ??
        'That didn’t save. Check your connection and try again.',
    )
  }
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'That didn’t save. Try again.'
