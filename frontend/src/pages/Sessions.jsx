import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, ConfirmActionDialog, Error, Field } from '../components/ui.jsx'
import { btnDanger, btnPrimary, grid, muted, row, tagDefault, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

export default function Sessions() {
  const [sessions, setSessions] = useState([])
  const [reviewing, setReviewing] = useState(null)
  const [review, setReview] = useState({ rating: '5', comment: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)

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
      await api(`/sessions/${session.id}/`, { method: 'PATCH', body, confirmed: true })
      setNotice('Session updated.')
      load()
    } catch (err) {
      setError(err)
    }
  }

  const act = async (session, action) => {
    setError(null)
    try {
      await api(`/sessions/${session.id}/${action}/`, { method: 'POST', confirmed: true })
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
        confirmed: true,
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
                <form className="flex flex-col gap-2" onSubmit={(e) => {
                  e.preventDefault()
                  const scheduledAt = new Date(e.target.elements.when.value).toISOString()
                  setConfirmAction({
                    title: 'Save this session time?',
                    description: `The session will be rescheduled to ${new Date(scheduledAt).toLocaleString()}.`,
                    confirmText: 'Save new time',
                    run: () => patch(s, { scheduled_at: scheduledAt }),
                  })
                }}>
                  <Field label="Reschedule">
                    <input type="datetime-local" name="when" defaultValue={s.scheduled_at.slice(0, 16)} />
                  </Field>
                  <div className={row}>
                    <button className={btnPrimary} type="submit">Save time</button>
                    <button type="button" className={btnDanger} onClick={() => setConfirmAction({
                      title: 'Cancel this session?',
                      description: 'This session will be marked cancelled for both participants. This cannot be undone.',
                      confirmText: 'Cancel session',
                      run: () => act(s, 'cancel'),
                    })}>Cancel session</button>
                    <button type="button" className={btnPrimary} onClick={() => setConfirmAction({
                      title: 'Mark this session complete?',
                      description: 'This records the session as completed and updates both participants’ streaks and achievements.',
                      confirmText: 'Mark complete',
                      run: () => act(s, 'done'),
                    })}>Mark done</button>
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
                        <button className={btnPrimary} onClick={() => setConfirmAction({
                          title: 'Submit this review?',
                          description: 'Your rating and comment will be saved as feedback for your partner.',
                          confirmText: 'Submit review',
                          run: () => submitReview(s),
                        })}>Submit review</button>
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
      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const run = confirmAction?.run
          setConfirmAction(null)
          run?.()
        }}
      />
    </>
  )
}
