'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody } from '@dronai/ui-kit'
import { signupSchema, type SignupInput } from '@/lib/auth/schemas'
import { signUpWithEmail, signInWithGoogle } from '@/lib/auth/actions'
import { authErrorMessage } from '@/lib/auth/error-message'

export default function SignupPage() {
  const router = useRouter()
  const [checkEmail, setCheckEmail] = React.useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({ resolver: zodResolver(signupSchema) })

  async function onSubmit(values: SignupInput) {
    try {
      const { session } = await signUpWithEmail(values.email, values.password, values.displayName)
      if (session) {
        router.push('/choose-product')
      } else {
        setCheckEmail(true)
      }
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

  if (checkEmail) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Panel className="w-full max-w-sm">
          <PanelBody className="flex flex-col gap-3 text-center">
            <h1 className="text-lg font-semibold">Check your email</h1>
            <p className="text-sm text-text-secondary">
              We sent a confirmation link — click it to activate your account, then log in.
            </p>
            <Link href="/login" className="text-accent-500 hover:underline">
              Back to login
            </Link>
          </PanelBody>
        </Panel>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Panel className="w-full max-w-sm">
        <PanelBody className="flex flex-col gap-4">
          <div>
            <h1 className="text-lg font-semibold">Create your DronAI account</h1>
            <p className="text-sm text-text-secondary">Start with a free organization.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Input placeholder="Full name" {...register('displayName')} />
              {errors.displayName && (
                <span className="text-xs text-danger-500">{errors.displayName.message}</span>
              )}
            </div>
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
              {isSubmitting ? 'Creating account…' : 'Create account'}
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
            Already have an account?{' '}
            <Link href="/login" className="text-accent-500 hover:underline">
              Log in
            </Link>
          </p>
        </PanelBody>
      </Panel>
    </main>
  )
}
