import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../App.jsx'
import { Error, Field } from '../components/ui.jsx'
import { authControl, btnPrimaryFull, muted } from '../components/ui.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false) //caps lock state
  const [passwordFocused, setPasswordFocused] = useState(false)

  useEffect(() => {
    const handleKeyEvent = (event) => {
      if (event.getModifierState) {
        setCapsLockOn(event.getModifierState('CapsLock'))
      }
    }
    window.addEventListener('keydown', handleKeyEvent)
    window.addEventListener('keyup', handleKeyEvent)
    return () => {
      window.removeEventListener('keydown', handleKeyEvent)
      window.removeEventListener('keyup', handleKeyEvent)
    }
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(form.username, form.password)
      navigate('/')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-deep p-6">
      <div className="grid min-h-[600px] w-full max-w-[1060px] overflow-hidden rounded-[20px] border border-line bg-card shadow-card-lg md:grid-cols-2">
        {/* Left Brand Panel */}
        <section className="flex flex-col justify-start bg-brand px-10 py-12 text-white max-md:px-7 max-md:py-8">
          <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="mb-6 h-10 w-auto self-start" />
          <h1 className="mb-3.5 text-[2rem] leading-[1.2] text-white">Teach one skill, learn another.</h1>
          <p className="mb-7 text-[0.96rem] leading-[1.6] text-white/[0.88]">
            Connect with peers, trade knowledge, and track your learning sessions in one place.
          </p>
          <ul className="grid list-none gap-3 p-0 text-[1.2rem] text-white/[0.92] [&>li::before]:mr-1.5 [&>li::before]:font-bold [&>li::before]:content-['✓_']">
            <li>Offer what you know and request what you want to learn</li>
            <li>Match with verified skill partners</li>
            <li>Schedule sessions and earn achievements</li>
          </ul>
        </section>

        {/* Right Login Form */}
        <section className="flex flex-col justify-start px-10 py-12 max-md:px-7 max-md:py-8">
          <Link
            to="/"
            className="mb-6 inline-flex w-fit items-center rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium text-ink no-underline transition-colors hover:border-accent hover:text-accent"
          >
            Back to home
          </Link>
          <div className="auth-header">
            <h2 className="mt-0 mb-1.5 text-[2.2rem] text-[#0f172a] dark:text-ink">Welcome to SkillSwap</h2>
            <p className={`${muted} mt-0 mb-6`}>Log in to your account to continue.</p>
          </div>

          <form onSubmit={submit} className="grid gap-4">
            <Error error={error} />

            <Field label="Username">
              <input
                className={authControl}
                value={form.username}
                autoComplete="username"
                placeholder="Enter your username"
                required
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </Field>

            <Field label="Password">
              <input
                type="password"
                value={form.password}
                autoComplete="current-password"
                className={`${authControl} text-base tracking-[0.05em]`}
                placeholder="••••••••"
                required
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              
            />
           {passwordFocused && capsLockOn && (
            <p className="caution-note" role="status">
              Caution: Caps Lock is on.
            </p>
      )}
            </Field>

            <button type="submit" className={btnPrimaryFull} disabled={busy}>
              {busy ? 'Logging in...' : 'Log in'}
            </button>

            <p className={`${muted} mt-2 mb-0 text-center text-[1.1rem]`}>
              No account yet? <Link to="/register" className="font-semibold text-auth-focus no-underline hover:underline">Create an account</Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}
