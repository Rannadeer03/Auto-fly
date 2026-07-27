import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // @dronai/ui-kit ships TS source (no build step, shared across web/ and
  // cloud/ via the npm workspace) — Next must transpile it like app code.
  transpilePackages: ['@dronai/ui-kit', '@dronai/map-kit'],
}

export default nextConfig
