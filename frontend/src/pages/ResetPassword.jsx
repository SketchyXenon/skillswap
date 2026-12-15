import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../App.jsx'
import { Error, Field } from '../components/ui.jsx'
import { authControl, btnPrimaryFull, muted } from '../components/ui.jsx'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (!token) {
      setError(new Error('This password reset link is missing its token. Request a new link.'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api('/auth/password-reset/confirm/', {
        method: 'POST',
        body: { token, new_password: password, password_confirm: passwordConfirm },
      })
      await logout()
      navigate('/login', { replace: true, state: { passwordResetSuccess: true } })
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-brand-deep p-[clamp(0.75rem,3vw,1.5rem)]">
      <section className="w-full max-w-xl rounded-2xl border border-line bg-card px-[clamp(1.25rem,5vw,3rem)] py-[clamp(1.5rem,5vw,3rem)] shadow-card-lg">
        <Link to="/" aria-label="SkillSwap home" className="mb-6 flex justify-center">
          <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="auth-brand-logo h-12 w-auto" />
        </Link>
        <header className="mb-6 text-center">
          <h1 className="mb-1.5 mt-0 text-[clamp(1.7rem,4.5vw,2.2rem)] leading-tight text-ink">Choose a new password</h1>
          <p className={`${muted} mb-0 mt-0`}>Use a new password that you haven’t used for this account before.</p>
        </header>

        {!token ? (
          <div className="grid gap-4">
            <Error error={{ title: 'Reset link is incomplete', message: 'Request a new password reset link and open it from your email.' }} />
            <Link to="/forgot-password" className="text-center font-semibold text-accent underline-offset-4 hover:underline">Request a new link</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <Error error={error} />
            <Field label="New password">
              <input
                type="password"
                className={authControl}
                value={password}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field label="Confirm new password">
              <input
                type="password"
                className={authControl}
                value={passwordConfirm}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                onChange={(event) => setPasswordConfirm(event.target.value)}
              />
            </Field>
            <button type="submit" className={btnPrimaryFull} disabled={busy}>
              {busy ? 'Updating password…' : 'Update password'}
            </button>
            <p className={`${muted} mb-0 mt-2 text-center text-sm`}>
              <Link to="/login" className="font-semibold text-accent underline-offset-4 hover:underline">Back to log in</Link>
            </p>
          </form>
        )}
      </section>
    </main>
  )
}
