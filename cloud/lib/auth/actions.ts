import { supabase } from '@/lib/supabase/client'

export async function signUpWithEmail(email: string, password: string, displayName: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  })
  if (error) throw error
  // data.session is null when the project requires email confirmation
  // (the default) — there's no session to redirect into yet, unlike
  // Firebase's createUserWithEmailAndPassword which signs in immediately.
  return data
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.user
}

// Unlike Firebase's signInWithPopup, Supabase OAuth is redirect-based — the
// browser navigates to Google and back, landing on redirectTo. There's
// nothing to await for a resulting user here; AuthProvider's
// onAuthStateChange picks up the new session once the browser returns.
export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/choose-product` },
  })
  if (error) throw error
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
