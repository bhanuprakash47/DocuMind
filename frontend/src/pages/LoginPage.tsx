import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { api } from '../api/client'
import { AuthLayout } from '../components/AuthLayout'
import { FormField } from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { extractApiErrorMessage, type LoginResponse } from '../types/api'
import {
  validateLogin,
  type FieldErrors,
  type LoginValues,
} from '../utils/validation'

interface StatusState {
  type: 'success' | 'error'
  text: string
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setSession, sessionNotice, clearSessionNotice } = useAuth()
  const routeState = location.state as { message?: string } | null
  const [values, setValues] = useState<LoginValues>({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState<FieldErrors<LoginValues>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [status, setStatus] = useState<StatusState | null>(
    routeState?.message ? { type: 'success', text: routeState.message } : null,
  )

  function handleChange(field: keyof LoginValues) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value
      setValues((prev) => ({ ...prev, [field]: nextValue }))
      setStatus(null)
      if (sessionNotice) {
        clearSessionNotice()
      }

      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }))
      }
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus(null)
    if (sessionNotice) {
      clearSessionNotice()
    }

    const validationErrors = validateLogin(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setErrors({})
    setIsSubmitting(true)

    try {
      const { data } = await api.post<LoginResponse>('/auth/login', {
        email: values.email.trim(),
        password: values.password,
      })
      setSession(data.token, data.user)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to sign in. Please try again.',
      )
      setStatus({ type: 'error', text: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const displayedStatus: StatusState | null =
    status ?? (sessionNotice ? { type: 'error', text: sessionNotice } : null)

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your email and password to continue."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/signup"
            className="font-medium text-neutral-900 underline-offset-4 hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField
          id="login-email"
          label="Email"
          type="email"
          value={values.email}
          onChange={handleChange('email')}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
          disabled={isSubmitting}
        />

        <FormField
          id="login-password"
          label="Password"
          type="password"
          value={values.password}
          onChange={handleChange('password')}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password}
          disabled={isSubmitting}
        />

        {displayedStatus && (
          <p
            role={displayedStatus.type === 'error' ? 'alert' : 'status'}
            className={
              displayedStatus.type === 'error'
                ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700'
                : 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800'
            }
          >
            {displayedStatus.text}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  )
}
