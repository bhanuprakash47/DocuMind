import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Loader2 } from 'lucide-react'
import { api } from '../api/client'
import { AuthLayout } from '../components/AuthLayout'
import { FormField } from '../components/FormField'
import {
  validateSignup,
  type FieldErrors,
  type SignupValues,
} from '../utils/validation'

interface StatusState {
  type: 'success' | 'error'
  text: string
}

export function SignupPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState<SignupValues>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<FieldErrors<SignupValues>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [status, setStatus] = useState<StatusState | null>(null)

  function handleChange(field: keyof SignupValues) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value
      setValues((prev) => ({ ...prev, [field]: nextValue }))
      setStatus(null)

      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }))
      }
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus(null)

    const validationErrors = validateSignup(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setErrors({})
    setIsSubmitting(true)

    try {
      await api.post('/auth/register', {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      })
      navigate('/login', {
        replace: true,
        state: { message: 'Account created! Please sign in.' },
      })
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.message ??
          'Unable to create account. Please try again.')
        : 'Unable to create account. Please try again.'
      setStatus({ type: 'error', text: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Sign up to upload and query your documents."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-neutral-900 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField
          id="signup-name"
          label="Full name"
          type="text"
          value={values.name}
          onChange={handleChange('name')}
          placeholder="Jane Doe"
          autoComplete="name"
          error={errors.name}
          disabled={isSubmitting}
        />

        <FormField
          id="signup-email"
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
          id="signup-password"
          label="Password"
          type="password"
          value={values.password}
          onChange={handleChange('password')}
          placeholder="Create a password"
          autoComplete="new-password"
          hint="Must be at least 8 characters."
          error={errors.password}
          disabled={isSubmitting}
        />

        <FormField
          id="signup-confirm-password"
          label="Confirm password"
          type="password"
          value={values.confirmPassword}
          onChange={handleChange('confirmPassword')}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          disabled={isSubmitting}
        />

        {status && (
          <p
            role={status.type === 'error' ? 'alert' : 'status'}
            className={
              status.type === 'error'
                ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700'
                : 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800'
            }
          >
            {status.text}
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
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}
