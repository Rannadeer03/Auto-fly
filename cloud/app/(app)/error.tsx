'use client'

import * as React from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { Button, Panel, PanelBody } from '@dronai/ui-kit'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error('App shell error:', error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Panel className="max-w-md">
        <PanelBody className="flex flex-col items-center gap-3 text-center">
          <AlertTriangle className="text-danger-500" size={28} />
          <h2 className="text-lg font-semibold">This page ran into a problem</h2>
          <p className="text-sm text-text-secondary">
            {error.message || 'An unexpected error occurred.'}
          </p>
          <div className="flex gap-2">
            <Button variant="accent" onClick={reset}>
              Try again
            </Button>
            <Link href="/organizations">
              <Button variant="outline">Back to dashboard</Button>
            </Link>
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}
