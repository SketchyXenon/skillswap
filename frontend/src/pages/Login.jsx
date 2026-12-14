import { useEffect, useState } from 'react'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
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
      <div className="grid w-full max-w-[1060px] overflow-hidden rounded-2xl border border-line bg-card shadow-card-lg sm:rounded-[20px] lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="hidden flex-col justify-center bg-brand px-[clamp(1.5rem,4vw,3rem)] py-12 text-white lg:flex">
          <h2 className="mb-3 text-[clamp(1.7rem,3vw,2.25rem)] leading-tight text-white">Teach one skill, learn another.</h2>
          <p className="mb-7 max-w-md text-base leading-relaxed text-white/90">
            Connect with peers, trade knowledge, and track your learning sessions in one place.
          </p>
          <ul className="m-0 grid list-none gap-3 p-0 text-sm leading-relaxed text-white/95">
            <li>Offer what you know and request what you want to learn</li>
            <li>Match with verified skill partners</li>
            <li>Schedule sessions and earn achievements</li>
          </ul>
        </aside>
      <section className="w-full max-w-xl justify-self-center px-[clamp(1.25rem,5vw,3rem)] py-[clamp(1.5rem,5vw,3rem)] lg:max-w-none">
        <Link to="/" aria-label="SkillSwap home" className="mb-6 flex w-full justify-center text-ink">
          <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="auth-brand-logo h-12 w-auto" />
        </Link>
        <Link to="/" className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#075985] bg-[#e0f2fe] px-3 py-2 text-sm font-semibold text-[#075985] no-underline transition-colors hover:border-[#064e73] hover:bg-[#075985] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#075985] dark:border-[#7dd3fc] dark:bg-[#082f49] dark:text-[#e0f2fe] dark:hover:bg-[#075985] dark:hover:text-white dark:focus-visible:outline-[#7dd3fc]">
          <ArrowLeft size={17} strokeWidth={2.25} aria-hidden="true" />
          <span>Back to home</span>
        </Link>
        <header className="mb-6 text-center">
          <h1 className="mt-0 mb-1.5 text-[clamp(1.7rem,4.5vw,2.2rem)] leading-tight text-ink">Welcome back</h1>
          <p className={`${muted} mt-0 mb-0`}>Log in to your SkillSwap account.</p>
        </header>

        <form onSubmit={submit} className="grid gap-4">
            {location.state?.registrationSuccess && (
              <p className="mb-0 rounded-lg border border-success-ink/20 bg-success px-4 py-3 text-sm font-medium text-success-ink" role="status">
                Account created. Log in with your username and password.
              </p>
            )}
            {location.state?.passwordResetSuccess && (
              <p className="mb-0 rounded-lg border border-success-ink/20 bg-success px-4 py-3 text-sm font-medium text-success-ink" role="status">
                Your password has been reset. Log in with your new password.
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

            <Link to="/forgot-password" className="text-center text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Forgot password?
            </Link>

            <p className={`${muted} mt-2 mb-0 text-center text-sm`}>
              New to SkillSwap? <Link to="/register" className="font-semibold text-accent underline-offset-4 hover:underline">Create an account</Link>
            </p>
          </form>
      </section>
      </div>
    </main>
  )
}
