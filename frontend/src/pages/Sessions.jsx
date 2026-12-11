import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error, Field } from '../components/ui.jsx'
import { btnDanger, btnPrimary, grid, muted, row, tagDefault, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

export default function Sessions() {
  const [sessions, setSessions] = useState([])
  const [reviewing, setReviewing] = useState(null)
  const [review, setReview] = useState({ rating: '5', comment: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setError(null)
    try {
      setSessions(await api('/sessions/'))
    } catch (err) {
      setError(err)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const patch = async (session, body) => {
    setError(null)
    try {
      await api(`/sessions/${session.id}/`, { method: 'PATCH', body })
      setNotice('Session updated.')
      load()
    } catch (err) {
      setError(err)
    }
  }

  const act = async (session, action) => {
    setError(null)
    try {
      const data = await api(`/sessions/${session.id}/${action}/`, { method: 'POST' })
      setNotice(action === 'done'
        ? 'Session done. Your streak and achievements were updated.'
        : 'Session cancelled.')
      load()
    } catch (err) {
      setError(err)
    }
  }

  const submitReview = async (session) => {
    setError(null)
    try {
      await api('/reviews/', {
        method: 'POST',
        body: { session: session.id, rating: Number(review.rating), comment: review.comment },
      })
      setReviewing(null)
      setReview({ rating: '5', comment: '' })
      setNotice('Review submitted.')
      load()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1>Sessions</h1>
      <p className={muted}>Each accepted swap creates two sessions, one per direction. Completing a session updates your streak.</p>
      <Error error={error} />
      {notice && <p className={muted}>{notice}</p>}
      {sessions.length === 0 && <p className={muted}>No sessions yet. Accept a swap request first.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {sessions.map((s) => {
          const swap = s.swap_request
          return (
            <Card key={s.id} title={`${swap.requester} and ${swap.receiver}`}>
              <span className={s.status === 'DONE' ? tagOk : s.status === 'CANCELLED' ? tagInactive : s.status === 'SCHEDULED' ? tagWarning : tagDefault}>{s.status}</span>
              <p><strong>{s.direction === 'REQUESTER_TEACHES' ? swap.requester : swap.receiver}</strong> teaches {s.direction === 'REQUESTER_TEACHES' ? swap.offered_offer.skill.name : swap.requested_offer.skill.name}</p>
              <p className={muted}>{new Date(s.scheduled_at).toLocaleString()} - {s.duration_mins} mins {s.location ? `at ${s.location}` : ''}</p>
              {s.status === 'SCHEDULED' && (
                <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); patch(s, { scheduled_at: new Date(e.target.elements.when.value).toISOString() }) }}>
                  <Field label="Reschedule">
                    <input type="datetime-local" name="when" defaultValue={s.scheduled_at.slice(0, 16)} />
                  </Field>
                  <div className={row}>
                    <button className={btnPrimary} type="submit">Save time</button>
                    <button type="button" className={btnDanger} onClick={() => act(s, 'cancel')}>Cancel session</button>
                    <button type="button" className={btnPrimary} onClick={() => act(s, 'done')}>Mark done</button>
                  </div>
                </form>
              )}
              {s.status === 'DONE' && (
                reviewing === s.id
                  ? <div className="flex flex-col gap-2">
                      <Field label="Rating">
                        <select value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>
                          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
                        </select>
                      </Field>
                      <Field label="Comment (optional)">
                        <textarea rows={2} value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} />
                      </Field>
                      <div className={row}>
                        <button className={btnPrimary} onClick={() => submitReview(s)}>Submit review</button>
                        <button className={btnPrimary} onClick={() => setReviewing(null)}>Close</button>
                      </div>
                    </div>
                  : <button className={btnPrimary} onClick={() => setReviewing(s.id)}>Review your partner</button>
              )}
              {s.status === 'CANCELLED' && <p className={muted}>This session was cancelled.</p>}
            </Card>
          )
        })}
      </div>
    </>
  )
}
