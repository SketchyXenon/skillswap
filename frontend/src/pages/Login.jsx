import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../App.jsx'
import { Error, Field } from '../components/ui.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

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
    <main className="page narrow">
      <h1>SkillSwap</h1>
      <p className="muted">Teach one skill, learn another. Log in to continue.</p>
      <form onSubmit={submit} className="card">
        <Error error={error} />
        <Field label="Username">
          <input value={form.username} autoComplete="username" required
            onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </Field>
        <Field label="Password">
          <input type="password" value={form.password} autoComplete="current-password" required
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button type="submit" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
        <p className="muted">No account yet? <Link to="/register">Register</Link></p>
      </form>
    </main>
  )
}
