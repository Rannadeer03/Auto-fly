/**
 * Hybrid connectivity resolver (see docs/ARCHITECTURE.md §3): the dashboard
 * tries the drone's LAN address directly first — full control, no relay
 * latency. If that's unreachable (different network, drone offline, or a
 * self-signed cert the browser hasn't been told to trust yet), the UI falls
 * back to cloud-relay for the small allowlisted command set only.
 */
export type DroneConnection = 'checking' | 'lan-direct' | 'unreachable'

export async function pingDroneLan(lanUrl: string, timeoutMs = 2500): Promise<boolean> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${lanUrl.replace(/\/$/, '')}/health`, {
      signal: controller.signal,
      mode: 'cors',
    })
    return response.ok
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}
