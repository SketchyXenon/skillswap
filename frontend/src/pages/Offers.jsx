import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error, Field } from '../components/ui.jsx'

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']

export default function Offers() {
  const [offers, setOffers] = useState([])
  const [mine, setMine] = useState([])
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState({ skill_id: '', description: '', level: 'BEGINNER', availability: '' })
  const [error, setError] = useState(null)
  const [showSuccess, setShowSuccess] = useState(false) /*replace the noticetype with modal*/

  const load = useCallback(() => {
    Promise.all([api('/offers/'), api('/offers/?mine=1'), api('/skills/')])
      .then(([browse, own, skillList]) => { setOffers(browse); setMine(own); setSkills(skillList) })
      .catch(setError)
  }, [])

  useEffect(load, [load])

  const addOffer = async (event) => {
    event.preventDefault()
    setError(null)
    try {
      await api('/offers/', { method: 'POST', body: { ...form, skill_id: Number(form.skill_id) } })
      setForm({ skill_id: '', description: '', level: 'BEGINNER', availability: '' })
      setShowSuccess(true)
      load()
    } catch (err) {
      setError(err)
    }
  }

  const toggleActive = async (offer) => {
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, { method: 'PATCH', body: { is_active: !offer.is_active } })
      load()
    } catch (err) {
      setError(err)
    }
  }

  const removeOffer = async (offer) => {
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, { method: 'DELETE' })
      load()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1>Skill Offers</h1>
      <p className="muted">What students can teach.</p>
      <Error error={error} />
      <div className="grid grid-lg">
        <Card title="Post a new offer">
          <form onSubmit={addOffer} className="inline-form">
            <Field label="Skill">
              <select value={form.skill_id} required
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}>
                <option value="">Choose a skill</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Description">
              <textarea required rows={4} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What exactly will you teach?" />
            </Field>
            <Field label="Level">
              <select value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="Availability (optional)">
              <input value={form.availability} placeholder="Weeknights, weekends..."
                onChange={(e) => setForm({ ...form, availability: e.target.value })} />
            </Field>
            <button type="submit" className="btn-primary-full">Post offer</button>
          </form>
        </Card>
        <Card title={`My offers (${mine.length})`}>
          {mine.length === 0 && <p className="muted">No offers yet.</p>}
          {mine.map((o) => (
            <div key={o.id} className="list-item">
              <div>
                <strong>{o.skill.name}</strong> <span className="tag">{o.level}</span>
                {!o.is_active && <span className="tag inactive">inactive</span>}
                <p className="muted">{o.description}</p>
              </div>
              <div className="row">
                <button onClick={() => toggleActive(o)}>{o.is_active ? 'Deactivate' : 'Activate'}</button>
                <button className="danger" onClick={() => removeOffer(o)}>Delete</button>
              </div>
            </div>
          ))}
        </Card>
      </div>
      <h2>Browse offers from other students</h2>
      <div className="grid">
        {offers.length === 0 && <p className="muted">No active offers yet.</p>}
        {offers.map((o) => (
          <Card key={o.id} title={o.skill.name}>
            <span className="tag">{o.level}</span>
            <p>{o.description}</p>
            <p className="muted">by {o.user}{o.availability ? ` - ${o.availability}` : ''}</p>
          </Card>
        ))}
      </div>
        {showSuccess && (
        <div className="modal-backdrop" onClick={() => setShowSuccess(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="offer-success-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon ok" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
                strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className="modal-title" id="offer-success-title">Offer Posted!</h3>
            <p className="modal-body">Your skill offer has been published and is now visible to other students.</p>
            <div className="modal-actions">
              <button className="btn-primary-full" onClick={() => setShowSuccess(false)}>Got it</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}