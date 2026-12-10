import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../App.jsx'
import { api } from '../api.js'
import { Error, Field } from '../components/ui.jsx'


const FALLBACK_PROGRAMS = [
  { id: 1, code: 'BSIT', name: 'Information Technology' },    
  { id: 2, code: 'BSMX', name: 'Mecatronics' },
  { id: 3, code: 'BIT-COMPUTER', name: 'Computer' },
  { id: 4, code: 'BIT-ELECTRONICS', name: 'Electronics' },
  { id: 5, code: 'BIT-ELECTRICAL', name: 'Electrical' },
  { id: 6, code: 'BIT-DRAFTING', name: 'Drafting' },
]

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [programs, setPrograms] = useState([])
  const [programsLoading, setProgramsLoading] = useState(true)

  const [form, setForm] = useState({
    username: '', email: '', password: '', student_id: '',
    program: '', year_level: '', bio: '',
  })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/programs/')
      .then((data) => {
        
        const list = Array.isArray(data) ? data : (data.results ?? [])
        setPrograms(list.length > 0 ? list : FALLBACK_PROGRAMS)
      })
      .catch((err) => {
        console.error('Failed to load programs:', err)
        setPrograms(FALLBACK_PROGRAMS)
      })
      .finally(() => setProgramsLoading(false))
  }, [])

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await register({
        ...form,
        program: Number(form.program),
        year_level: form.year_level ? Number(form.year_level) : null,
      })
      navigate('/')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page narrow">
      <h1>Create your account</h1>
      <form onSubmit={submit} className="card">
        <Error error={error} />

        <Field label="Username">
        <input value={form.username} required onChange={set('username')} />
        </Field>

        <Field label="Email">
        <input type="email" value={form.email} required onChange={set('email')} />
        </Field>

        <Field label="Password (8+ characters)">
        <input
        type="password"
        value={form.password}
        required
        minLength={8}
        onChange={set('password')}
        />
        </Field>

        <Field label="Confirm Password">
        <input
        type="password"
        value={form.confirmPassword}
        required
        minLength={8}
        onChange={set('confirmPassword')}
        />

        {form.confirmPassword &&
        form.password !== form.confirmPassword && (
        <small style={{ color: '#dc2626' }}>
        Passwords do not match.
        </small>
        )}

       {form.confirmPassword &&
        form.password === form.confirmPassword && (
        <small style={{ color: '#16a34a' }}>
         Passwords match!
         </small>
        )}
        </Field>

        <Field label="Student ID">
        <input value={form.student_id} required onChange={set('student_id')} />
        </Field>

        <Field label="Program">
          <select
            value={form.program}
            required
            disabled={programsLoading}
            onChange={set('program')}
          >
            <option value="">
              {programsLoading ? 'Loading programs...' : 'Choose a program'}
            </option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} - {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Year level (optional)">
          <input type="number" min="1" max="6" value={form.year_level} onChange={set('year_level')} />
        </Field>

        <Field label="Short bio (optional)">
          <textarea value={form.bio} rows={2} onChange={set('bio')} />
        </Field>

        <button type="submit" disabled={busy}>{busy ? 'Creating...' : 'Register'}</button>
        <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
      </form>
    </main>
  )
}