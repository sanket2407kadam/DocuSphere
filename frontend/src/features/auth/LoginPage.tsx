import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { getDashboardPath } from './dashboardRoute'
import { loginSchema, type LoginValues } from './authSchemas'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  async function onSubmit(values: LoginValues) {
    setError('')
    try {
      const signedInUser = await login(values.username, values.password)
      navigate(getDashboardPath(signedInUser))
    } catch (requestError: unknown) {
      if (isAxiosError(requestError) && [400, 401].includes(requestError.response?.status ?? 0)) {
        setError('We could not verify those credentials. Check them and try again.')
      } else {
        setError('Sign in is temporarily unavailable. Check your connection and try again.')
      }
    }
  }

  return (
    <main className="auth-layout">
      <title>Sign in | DocuSphere</title>
      <meta name="description" content="Sign in to your secure DocuSphere workspace to find and manage shared documents." />
      <meta name="robots" content="noindex, nofollow" />
      <aside className="auth-brand" aria-label="DocuSphere">
        <Link className="auth-brand-lockup" to="/login">
          <span className="auth-brand-mark">D</span>
          <span>
            <strong>DocuSphere</strong>
            <small>Secure. Organize. Collaborate.</small>
          </span>
        </Link>
        <div className="auth-visual">
          <p>One secure source of truth for every important document.</p>
        </div>
        <div className="auth-trust-note"><ShieldCheck size={16} /><span>Private shared workspace</span></div>
      </aside>
      <section className="auth-panel">
        <form className="auth-card" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="auth-card-heading">
            <span className="auth-card-icon"><LockKeyhole size={18} /></span>
            <p className="eyebrow">Secure workspace</p>
          </div>
          <h1 id="login-title">Welcome back.</h1>
          <p className="auth-intro">Sign in to the shared workspace.</p>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <label htmlFor="login-username">
            Username
            <input
              id="login-username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={errors.username ? 'login-username-error' : undefined}
              {...register('username')}
            />
            {errors.username && <span className="field-error" id="login-username-error">{errors.username.message}</span>}
          </label>
          <label htmlFor="login-password">
            Password
            <span className="password-field">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                {...register('password')}
              />
              <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
            {errors.password && <span className="field-error" id="login-password-error">{errors.password.message}</span>}
          </label>
          <button className="gold-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><span className="button-spinner" />Signing in…</> : 'Sign in'}
          </button>
          <p className="auth-switch">New to DocuSphere? <Link to="/register">Create an account</Link></p>
        </form>
      </section>
    </main>
  )
}
