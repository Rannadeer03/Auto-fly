'use client'

import Link from 'next/link'
import { Sprout, Fish } from 'lucide-react'
import { Panel, PanelBody } from '@dronai/ui-kit'

export default function ChooseProductPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Choose a product</h1>
        <p className="text-text-secondary">
          Agriculture and Aquaculture are independent operations centers — pick one to continue.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link href="/agriculture" className="theme-agriculture">
          <Panel className="h-full transition-transform hover:scale-[1.01]">
            <PanelBody className="flex flex-col items-start gap-3">
              <Sprout className="text-accent-500" size={28} />
              <h2 className="text-lg font-semibold">Agriculture</h2>
              <p className="text-sm text-text-secondary">
                Fields, mission planner, crop analysis, spraying, flight reports.
              </p>
            </PanelBody>
          </Panel>
        </Link>

        <Link href="/aquaculture" className="theme-aquaculture">
          <Panel className="h-full transition-transform hover:scale-[1.01]">
            <PanelBody className="flex flex-col items-start gap-3">
              <Fish className="text-accent-500" size={28} />
              <h2 className="text-lg font-semibold">Aquaculture</h2>
              <p className="text-sm text-text-secondary">
                Fish farms, ponds, feed planner, feed missions, fish health.
              </p>
            </PanelBody>
          </Panel>
        </Link>
      </div>
    </div>
  )
}
