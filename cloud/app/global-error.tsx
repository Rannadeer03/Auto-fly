'use client'

// Next.js requires global-error.tsx to render its own <html>/<body> — it
// replaces the root layout entirely when an error escapes everything else
// (including providers.tsx itself), so it can't rely on ui-kit's Panel/
// Button or app/globals.css having loaded correctly.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#0a0a0f', color: '#f2f2f7' }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            padding: '1.5rem',
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ color: '#a3a3b3', maxWidth: '28rem' }}>
            An unexpected error occurred. Reloading usually fixes this — if it keeps happening,
            contact support with the reference below.
          </p>
          {error.digest && (
            <code style={{ fontSize: '0.75rem', color: '#64647a' }}>Ref: {error.digest}</code>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: '0.5rem',
              padding: '0.5rem 1rem',
              borderRadius: '8px',
              background: '#8b5cf6',
              color: '#0a0a0f',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
