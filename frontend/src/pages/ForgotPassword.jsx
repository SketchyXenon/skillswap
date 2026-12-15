import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { Error, Field } from '../components/ui.jsx'
import { authControl, btnPrimaryFull, muted } from '../components/ui.jsx'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/auth/password-reset/', { method: 'POST', body: { email } })
      setSent(true)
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
          <h1 className="mb-1.5 mt-0 text-[clamp(1.7rem,4.5vw,2.2rem)] leading-tight text-ink">Reset your password</h1>
          <p className={`${muted} mb-0 mt-0`}>Enter the email address on your account and we’ll send a reset link if it matches.</p>
        </header>

        {sent ? (
          <div className="grid gap-4">
            <p className="m-0 rounded-lg border border-success-ink/20 bg-success px-4 py-3 text-sm font-medium text-success-ink" role="status" aria-live="polite">
              If an account with that email exists, a password reset link has been sent. In local development, check the backend terminal for the email.
            </p>
            <Link to="/login" className="text-center font-semibold text-accent underline-offset-4 hover:underline">Back to log in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <Error error={error} />
            <Field label="Email address">
              <input
                type="email"
                className={authControl}
                value={email}
                autoComplete="email"
                maxLength={254}
                required
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <button type="submit" className={btnPrimaryFull} disabled={busy}>
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
            <p className={`${muted} mb-0 mt-2 text-center text-sm`}>
              Remembered it? <Link to="/login" className="font-semibold text-accent underline-offset-4 hover:underline">Log in</Link>
            </p>
          </form>
        )}
      </section>
    </main>
  )
}
