'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody } from '@dronai/ui-kit'
import { loginSchema, type LoginInput } from '@/lib/auth/schemas'
import { signInWithEmail, signInWithGoogle } from '@/lib/auth/actions'
import { authErrorMessage } from '@/lib/auth/error-message'

export default function LoginPage() {
  const router = useRouter()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginInput) {
    try {
      await signInWithEmail(values.email, values.password)
      router.push('/choose-product')
    } catch (error) {
      toast.error(authErrorMessage(error))
    }
  }

  async function onGoogleSignIn() {
    try {
      // Redirect-based (see lib/auth/actions.ts) — the browser navigates to
      // Google and back to /choose-product directly; nothing to push here.
      await signInWithGoogle()
    } catch (error) {
      toast.error(authErrorMessage(error))
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Panel className="w-full max-w-sm">
        <PanelBody className="flex flex-col gap-4">
          <div>
            <h1 className="text-lg font-semibold">Log in to DronAI</h1>
            <p className="text-sm text-text-secondary">Welcome back.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Input placeholder="Email" type="email" {...register('email')} />
              {errors.email && <span className="text-xs text-danger-500">{errors.email.message}</span>}
            </div>
            <div className="flex flex-col gap-1">
              <Input placeholder="Password" type="password" {...register('password')} />
              {errors.password && (
                <span className="text-xs text-danger-500">{errors.password.message}</span>
              )}
            </div>
            <Button type="submit" variant="accent" disabled={isSubmitting}>
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </Button>
          </form>

          <div className="flex items-center gap-2 text-xs text-text-tertiary">
            <div className="h-px flex-1 bg-border" />
            or
            <div className="h-px flex-1 bg-border" />
          </div>

          <Button variant="outline" onClick={onGoogleSignIn}>
            Continue with Google
          </Button>

          <p className="text-center text-sm text-text-secondary">
            No account?{' '}
            <Link href="/signup" className="text-accent-500 hover:underline">
              Sign up
            </Link>
          </p>
        </PanelBody>
      </Panel>
    </main>
  )
}
