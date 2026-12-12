'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import type { AuthFormData } from '@/validations'

import { Button } from '@/components/atoms'
import {
  directTrafficSource,
  readTrafficSourceCookie,
  track,
} from '@/libs/analytics'
import { logger } from '@/libs/Logger'
import { NEWSLETTER_NAME } from '@/libs/newsletter/newsletterName'
import { createClient } from '@/libs/supabase/client'
import { Toast } from '@/libs/Toast'
import { getSafeRedirectPath } from '@/utils/Redirect'
import { WEEKLY_MAKEOVER_PARAM } from '@/utils/weeklyMakeoverParam'
import { authFormSchema } from '@/validations'

type AuthMode = 'sign-in' | 'sign-up'

type AuthFormProps = {
  next?: string
}

const inputStyles = (hasError: boolean): string =>
  `w-full rounded border bg-surface p-3 text-text placeholder-gray-400 focus:ring-2 focus:outline-none ${
    hasError
      ? 'border-red-500 focus:border-red-500 focus:ring-red-500/50'
      : 'border-gray-600 focus:border-blue-400 focus:ring-blue-400'
  }`

export const AuthForm = ({ next }: AuthFormProps) => {
  const router = useRouter()
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const redirectPath = getSafeRedirectPath(next)
  const isSignUp = mode === 'sign-up'

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<AuthFormData>({
    resolver: zodResolver(authFormSchema),
    mode: 'onBlur',
    defaultValues: { weeklyMakeover: true },
  })

  const onSubmit = async ({
    email,
    password,
    weeklyMakeover,
  }: AuthFormData): Promise<void> => {
    setIsSubmitting(true)
    const supabase = createClient()

    try {
      if (isSignUp) {
        const source =
          readTrafficSourceCookie() ??
          directTrafficSource(window.location.pathname)
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`,
            // The profile trigger copies the source onto the user row. Confirming the account
            // adds the address to the email list when weekly_makeover is true.
            data: {
              weekly_makeover: weeklyMakeover,
              signup_source: source.source,
              signup_medium: source.medium,
              signup_campaign: source.campaign,
              signup_referrer: source.referrer,
              signup_landing_path: source.landingPath,
            },
          },
        })
        if (error) {
          Toast.error(error.message)
          return
        }
        // An address that already has an account comes back with no identities, not an error
        if (data.user?.identities?.length) {
          track('sign_up', {
            method: 'email',
            source: source.source,
            medium: source.medium,
            campaign: source.campaign,
          })
          if (weeklyMakeover) {
            track('email_subscribe', { path: window.location.pathname })
          }
        }
        // With email confirmation on, there is no session until the link is clicked
        if (!data.session) {
          Toast.success('Check your email to confirm your account.')
          return
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) {
          Toast.error(error.message)
          return
        }
      }

      router.push(redirectPath)
      router.refresh()
    } catch (error) {
      logger.error('Auth form error', { error: String(error) })
      Toast.error('Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Google has one button for both, so a new account joins the list unless the box was unchecked.
  // The callback adds it, since Google sign-ups carry no metadata of ours.
  const signInWithGoogle = async (): Promise<void> => {
    const callback = new URLSearchParams({ next: redirectPath })
    if (!getValues('weeklyMakeover')) callback.set(WEEKLY_MAKEOVER_PARAM, '0')
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?${callback.toString()}`,
      },
    })
    // On success the browser navigates to Google, so only errors land here
    if (error) Toast.error(error.message)
  }

  return (
    <div className='mx-auto max-w-md'>
      <h1 className='mb-6 text-center text-2xl font-bold text-text'>
        {isSignUp ? 'Create your account' : 'Sign in'}
      </h1>

      {isSignUp && (
        <label className='mb-6 flex items-start gap-3 text-sm text-text-muted'>
          <input
            {...register('weeklyMakeover')}
            type='checkbox'
            className='mt-0.5 size-4 shrink-0 accent-primary'
          />
          <span>
            <span className='font-medium text-text'>
              Send me {NEWSLETTER_NAME}
            </span>
            <span className='block'>
              New recipes by email, at most once a week. Unsubscribe any time.
            </span>
          </span>
        </label>
      )}

      <button
        type='button'
        onClick={signInWithGoogle}
        className='w-full rounded border border-gray-600 bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:bg-background'
      >
        Continue with Google
      </button>

      <div className='my-6 flex items-center gap-3'>
        <div className='h-px flex-1 bg-gray-600' />
        <span className='text-sm font-medium text-text-muted'>or</span>
        <div className='h-px flex-1 bg-gray-600' />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className='space-y-3' noValidate>
        <div>
          <label
            htmlFor='email'
            className='mb-2 block text-sm font-medium text-text-muted'
          >
            Email
          </label>
          <input
            {...register('email')}
            id='email'
            type='email'
            autoComplete='email'
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={inputStyles(Boolean(errors.email))}
            placeholder='your@email.com'
          />
          <div className='min-h-5'>
            {errors.email && (
              <p id='email-error' className='mt-1 text-sm text-red-500'>
                {errors.email.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor='password'
            className='mb-2 block text-sm font-medium text-text-muted'
          >
            Password
          </label>
          <input
            {...register('password')}
            id='password'
            type='password'
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            aria-invalid={errors.password ? 'true' : 'false'}
            aria-describedby={errors.password ? 'password-error' : undefined}
            className={inputStyles(Boolean(errors.password))}
            placeholder='At least 8 characters'
          />
          <div className='min-h-5'>
            {errors.password && (
              <p id='password-error' className='mt-1 text-sm text-red-500'>
                {errors.password.message}
              </p>
            )}
          </div>
        </div>


        <Button type='submit' disabled={isSubmitting} className='w-full'>
          {isSubmitting ? 'Please wait...' : isSignUp ? 'Sign up' : 'Sign in'}
        </Button>
      </form>

      {isSignUp && (
        <p className='mt-4 text-center text-xs text-text-muted'>
          By signing up you agree to the{' '}
          <Link href='/terms' className='underline hover:text-text'>
            terms
          </Link>{' '}
          and{' '}
          <Link href='/privacy' className='underline hover:text-text'>
            privacy policy
          </Link>
          .
        </p>
      )}

      <p className='mt-6 text-center text-sm text-text-muted'>
        {isSignUp ? 'Already have an account?' : 'Need an account?'}{' '}
        <button
          type='button'
          onClick={() => setMode(isSignUp ? 'sign-in' : 'sign-up')}
          className='font-medium text-blue-400 hover:text-blue-300 hover:underline'
        >
          {isSignUp ? 'Sign in' : 'Sign up'}
        </button>
      </p>
    </div>
  )
}
