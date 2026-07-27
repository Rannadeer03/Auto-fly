import { AuthError } from '@supabase/supabase-js'

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  user_already_exists: 'An account with this email already exists.',
  weak_password: 'Password is too weak.',
  over_request_rate_limit: 'Too many attempts. Try again later.',
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof AuthError) {
    return MESSAGES[error.code ?? ''] ?? error.message ?? 'Something went wrong. Please try again.'
  }
  return 'Something went wrong. Please try again.'
}
