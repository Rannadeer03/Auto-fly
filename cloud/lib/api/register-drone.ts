import { supabase } from '@/lib/supabase/client'

export async function registerDrone(input: {
  droneCode: string
  verificationCode: string
  orgId: string
}): Promise<{ droneId: string; deviceEmail: string; devicePassword: string }> {
  const { data, error } = await supabase.functions.invoke('register-drone', {
    body: input,
  })
  if (error) {
    // FunctionsHttpError carries the actual response body with our own
    // { error: string } shape in .context — surface that instead of the
    // generic "Edge Function returned a non-2xx status code" message.
    const context = (error as { context?: Response }).context
    if (context) {
      const body = await context.json().catch(() => null)
      throw new Error(body?.error ?? error.message)
    }
    throw error
  }
  return data
}
