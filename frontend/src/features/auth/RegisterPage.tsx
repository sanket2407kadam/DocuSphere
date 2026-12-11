import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { getDashboardPath } from './dashboardRoute'
import { registrationSchema, type RegistrationValues } from './authSchemas'

export function RegisterPage() {
  const { register: createAccount } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  async function onSubmit(values: RegistrationValues) {
    setError('')
    try {
      const account = {
        first_name: values.first_name,
        last_name: values.last_name,
        username: values.username,
        email: values.email,
        password: values.password,
      }
      const user = await createAccount(account)
      navigate(getDashboardPath(user))
    } catch (requestError: unknown) {
      setError(getRegistrationError(requestError))
    }
  }

  return (
    <main className="auth-layout">
      <title>Create an account | DocuSphere</title>
      <meta name="description" content="Create a DocuSphere account to access the secure shared document workspace." />
      <meta name="robots" content="noindex, nofollow" />
      <aside className="auth-brand" aria-label="DocuSphere">
        <Link className="auth-brand-lockup" to="/login">
          <span className="auth-brand-mark">D</span>
          <span><strong>DocuSphere</strong><small>Secure. Organize. Collaborate.</small></span>
        </Link>
        <div className="auth-visual">
          <p>One secure source of truth for every important document.</p>
        </div>
        <div className="auth-trust-note"><ShieldCheck size={16} /><span>Private shared workspace</span></div>
      </aside>
      <section className="auth-panel">
        <form className="auth-card register-card" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="auth-card-heading">
            <span className="auth-card-icon"><LockKeyhole size={18} /></span>
            <p className="eyebrow">Create your account</p>
          </div>
          <h1 id="register-title">Join DocuSphere.</h1>
          <p className="auth-intro">Create a user account for the shared workspace.</p>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <div className="form-grid">
            <label htmlFor="register-first-name">First name
              <input id="register-first-name" autoComplete="given-name" aria-invalid={Boolean(errors.first_name)} {...register('first_name')} />
              {errors.first_name && <span className="field-error">{errors.first_name.message}</span>}
            </label>
            <label htmlFor="register-last-name">Last name
              <input id="register-last-name" autoComplete="family-name" aria-invalid={Boolean(errors.last_name)} {...register('last_name')} />
              {errors.last_name && <span className="field-error">{errors.last_name.message}</span>}
            </label>
          </div>
          <label htmlFor="register-username">Username
            <input id="register-username" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={Boolean(errors.username)} {...register('username')} />
            {errors.username && <span className="field-error">{errors.username.message}</span>}
          </label>
          <label htmlFor="register-email">Email
            <input id="register-email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...register('email')} />
            {errors.email && <span className="field-error">{errors.email.message}</span>}
          </label>
          <label htmlFor="register-password">Password
            <span className="password-field">
              <input id="register-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" aria-invalid={Boolean(errors.password)} {...register('password')} />
              <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
            {errors.password && <span className="field-error">{errors.password.message}</span>}
          </label>
          <label htmlFor="register-confirm-password">Confirm password
            <input id="register-confirm-password" type="password" autoComplete="new-password" aria-invalid={Boolean(errors.confirmPassword)} {...register('confirmPassword')} />
            {errors.confirmPassword && <span className="field-error">{errors.confirmPassword.message}</span>}
          </label>
          <p className="auth-registration-note">Your account starts with standard user access.</p>
          <button className="gold-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><span className="button-spinner" />Creating account…</> : 'Create account'}
          </button>
          <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
        </form>
      </section>
    </main>
  )
}

function getRegistrationError(error: unknown) {
  if (isAxiosError(error)) {
    const data = error.response?.data
    if (typeof data === 'object' && data) {
      const messages = Object.values(data)
        .flatMap((value) => Array.isArray(value) ? value : [value])
        .filter((value): value is string => typeof value === 'string')
      if (messages.length) return messages.join(' ')
    }
  }
  return 'Account registration is unavailable. Check your connection and try again.'
}
