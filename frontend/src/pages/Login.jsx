import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../App.jsx'
import { Error, Field } from '../components/ui.jsx'
import { authControl, btnPrimaryFull, muted } from '../components/ui.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: location.state?.username ?? '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false) //caps lock state
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-brand-deep p-[clamp(0.75rem,3vw,1.5rem)]">
      <div className="grid min-h-0 w-full max-w-[1060px] overflow-hidden rounded-2xl border border-line bg-card shadow-card-lg lg:min-h-[600px] lg:grid-cols-2 sm:rounded-[20px]">
        {/* Left Brand Panel */}
        <section className="flex flex-col justify-start bg-brand px-[clamp(1.25rem,4vw,2.5rem)] py-[clamp(1.5rem,4vw,3rem)] text-white">
          <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="mb-5 h-9 w-auto self-start sm:mb-6 sm:h-10" />
          <h1 className="mb-3.5 text-[clamp(1.6rem,4vw,2rem)] leading-[1.2] text-white">Teach one skill, learn another.</h1>
          <p className="mb-7 text-[0.96rem] leading-[1.6] text-white/[0.88]">
            Connect with peers, trade knowledge, and track your learning sessions in one place.
          </p>
          <ul className="grid list-none gap-2.5 p-0 text-[clamp(0.95rem,2vw,1.1rem)] text-white/[0.92] [&>li::before]:mr-1.5 [&>li::before]:font-bold [&>li::before]:content-['✓_'] sm:gap-3">
            <li>Offer what you know and request what you want to learn</li>
            <li>Match with verified skill partners</li>
            <li>Schedule sessions and earn achievements</li>
          </ul>
        </section>

        {/* Right Login Form */}
        <section className="flex flex-col justify-start px-[clamp(1.25rem,4vw,2.5rem)] py-[clamp(1.5rem,4vw,3rem)]">
          <Link
            to="/"
            className="mb-6 inline-flex w-fit items-center rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium text-ink no-underline transition-colors hover:border-accent hover:text-accent"
          >
            Back to home
          </Link>
          <div className="auth-header">
            <h2 className="mt-0 mb-1.5 text-[clamp(1.7rem,4.5vw,2.2rem)] leading-tight text-[#0f172a] dark:text-ink">Welcome to SkillSwap</h2>
            <p className={`${muted} mt-0 mb-6`}>Log in to your account to continue.</p>
          </div>

          <form onSubmit={submit} className="grid gap-4">
            {location.state?.registrationSuccess && (
              <p className="mb-0 rounded-lg border border-success-ink/20 bg-success px-4 py-3 text-sm font-medium text-success-ink" role="status">
                Account created. Log in with your username and password.
              </p>
            )}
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

            <div className="flex flex-col gap-[0.2rem] text-[0.9rem] text-muted dark:text-ink">
              <label htmlFor="login-password">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  autoComplete="current-password"
                  className={`${authControl} pr-12 text-base tracking-[0.05em]`}
                  placeholder="••••••••"
                  required
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border-0 bg-transparent p-2 text-muted transition-colors hover:bg-transparent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent"
                >
                  {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
              {passwordFocused && capsLockOn && (
                <p className="caution-note" role="status">
                  Caution: Caps Lock is on.
                </p>
              )}
            </div>

            <button type="submit" className={btnPrimaryFull} disabled={busy}>
              {busy ? 'Logging in...' : 'Log in'}
            </button>

            <p className={`${muted} mt-2 mb-0 text-center text-[1.1rem]`}>
              No account yet? <Link to="/register" className="font-semibold text-auth-focus no-underline hover:underline">Create an account</Link>
            </p>
          </form>
        </section>
      </div>
      <nav aria-label="Legal" className="mt-4 flex gap-5 text-sm text-white/75">
        <Link to="/terms" className="text-white/80 hover:text-white">Terms</Link>
        <Link to="/privacy" className="text-white/80 hover:text-white">Privacy</Link>
      </nav>
    </main>
  )
}
