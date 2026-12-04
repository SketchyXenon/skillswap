import { useState } from 'react'
import { api } from '../api.js'
import { Error, Field } from '../components/ui.jsx'

// Shared form: request a swap against someone's offer using one of my offers.
export default function SwapRequestForm({ offer, myOffers, onDone, onCancel }) {
  const [offeredOfferId, setOfferedOfferId] = useState(myOffers[0]?.id ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/swap-requests/', {
        method: 'POST',
        body: { requested_offer_id: offer.id, offered_offer_id: Number(offeredOfferId), message },
      })
      onDone()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  if (!myOffers.length) {
    return (
      <div>
        <p className="muted">You need an active offer of your own before requesting a swap.</p>
        <button onClick={onCancel}>Close</button>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="inline-form">
      <strong>Request swap for: {offer.skill.name}</strong>
      <Error error={error} />
      <Field label="What you will teach in return">
        <select value={offeredOfferId} onChange={(e) => setOfferedOfferId(e.target.value)} required>
          {myOffers.map((o) => (
            <option key={o.id} value={o.id}>{o.skill.name} ({o.level})</option>
          ))}
        </select>
      </Field>
      <Field label="Message">
        <textarea value={message} onChange={(e) => setMessage(e.target.value)}
          placeholder="Hi! I would like to swap skills with you." rows={2} />
      </Field>
      <div className="row">
        <button type="submit" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
