import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../App.jsx'
import { Error, Field } from '../components/ui.jsx'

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
    <main className="auth-layout">
      <div className="auth-container">
        {/* Left Brand Panel */}
        <section className="auth-brand">
          <div className="brand-badge">SkillSwap</div>
          <h1>Teach one skill, learn another.</h1>
          <p className="brand-subtitle">
            Connect with peers, trade knowledge, and track your learning sessions in one place.
          </p>
          <ul className="brand-perks">
            <li>Offer what you know and request what you want to learn</li>
            <li>Match with verified skill partners</li>
            <li>Schedule sessions and earn achievements</li>
          </ul>
        </section>

        {/* Right Login Form */}
        <section className="auth-form-panel">
          <div className="auth-header">
            <h2>Welcome to SkillSwap</h2>
            <p className="muted">Log in to your account to continue.</p>
          </div>

          <form onSubmit={submit} className="auth-form">
            <Error error={error} />

            <Field label="Username">
              <input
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

            <button type="submit" className="btn-primary-full" disabled={busy}>
              {busy ? 'Logging in...' : 'Log in'}
            </button>

            <p className="muted auth-footer">
              No account yet? <Link to="/register">Create an account</Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}