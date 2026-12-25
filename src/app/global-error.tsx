'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  const showDebugDetails = process.env.NODE_ENV !== 'production'

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          backgroundColor: '#faf9f5',
          color: '#1f1d1a',
        }}
      >
        <main
          style={{
            maxWidth: '48rem',
            minHeight: '100dvh',
            margin: '0 auto',
            padding: '4rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'center',
            gap: '1rem',
          }}
        >
          <p
            style={{
              fontSize: '0.875rem',
              fontWeight: 500,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#6b665e',
              margin: 0,
            }}
          >
            Application error
          </p>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 600, margin: 0 }}>
            The app needs a fresh start.
          </h1>
          <p style={{ maxWidth: '42rem', color: '#57534e', margin: 0 }}>
            Try again in a moment. If this keeps happening, an administrator should review the
            server logs.
          </p>
          {showDebugDetails ? (
            <pre
              style={{
                width: '100%',
                overflowX: 'auto',
                borderRadius: '0.5rem',
                backgroundColor: '#f0eee8',
                padding: '1rem',
                fontSize: '0.875rem',
              }}
            >
              {error.message}
            </pre>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              borderRadius: '0.375rem',
              border: '1px solid transparent',
              backgroundColor: '#1f1d1a',
              color: '#faf9f5',
              padding: '0.5rem 1rem',
              fontSize: '0.875rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </main>
      </body>
    </html>
  )
}
