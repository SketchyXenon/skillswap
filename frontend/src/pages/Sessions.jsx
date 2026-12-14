import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid, Toast } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnSecondary, grid, muted, row, tagDefault, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

function toLocalDateTimeValue(timestamp) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

export default function Sessions() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [reviewing, setReviewing] = useState(null)
  const [review, setReview] = useState({ rating: '5', comment: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [plans, setPlans] = useState({})
  const [expandedPlanId, setExpandedPlanId] = useState(null)
  const [planLoadingId, setPlanLoadingId] = useState(null)
  const [planErrors, setPlanErrors] = useState({})
  const { status: aiStatus } = useAIStatus()

  const load = useCallback(async () => {
    setError(null)
    setLoading(true)
    try {
      setSessions(await api('/sessions/'))
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const getPlan = async (sessionId) => {
    if (planLoadingId === sessionId) return
    if (plans[sessionId]) {
      setExpandedPlanId((current) => current === sessionId ? null : sessionId)
      return
    }
    setPlanLoadingId(sessionId)
    setPlanErrors((current) => ({ ...current, [sessionId]: null }))
    try {
      const result = await api(`/ai/sessions/${sessionId}/plan/`)
      setPlans((current) => ({ ...current, [sessionId]: result }))
      setExpandedPlanId(sessionId)
    } catch (err) {
      setPlanErrors((current) => ({ ...current, [sessionId]: err }))
    } finally {
      setPlanLoadingId(null)
    }
  }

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
      const confirmationPhrase = action === 'cancel' ? 'CANCEL' : action === 'done' ? 'DONE' : undefined
      await api(`/sessions/${session.id}/${action}/`, {
        method: 'POST',
        body: confirmationPhrase ? { confirmation_phrase: confirmationPhrase } : undefined,
        confirmed: true,
      })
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
      <AIStatusNotice />
      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice('')} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}
      {!loading && !error && sessions.length === 0 && <p className={muted}>No sessions yet. Accept a swap request first.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {sessions.map((s) => {
          const swap = s.swap_request
          return (
            <Card key={s.id} title={`${swap.requester} and ${swap.receiver}`}>
              <span className={s.status === 'DONE' ? tagOk : s.status === 'CANCELLED' ? tagInactive : s.status === 'SCHEDULED' ? tagWarning : tagDefault}>{s.status}</span>
              <p><strong>{s.direction === 'REQUESTER_TEACHES' ? swap.requester : swap.receiver}</strong> teaches {s.direction === 'REQUESTER_TEACHES' ? swap.offered_offer.skill.name : swap.requested_offer.skill.name}</p>
              <p className={muted}>{new Date(s.scheduled_at).toLocaleString()} - {s.duration_mins} mins {s.location ? `at ${s.location}` : ''}</p>
              {s.status === 'SCHEDULED' && (
                <div className="mb-3">
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={planLoadingId === s.id || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)}
                    onClick={() => getPlan(s.id)}
                  >
                    {planLoadingId === s.id
                      ? 'Planning…'
                      : expandedPlanId === s.id ? 'Hide study plan' : 'Build study plan'}
                  </button>
                  {planErrors[s.id] && <Error error={planErrors[s.id]} className="mt-3" />}
                  {expandedPlanId === s.id && plans[s.id] && (
                    <div className="mt-3 rounded-lg border border-line bg-canvas p-4">
                      <p className="mb-0 mt-0 whitespace-pre-line leading-relaxed">{plans[s.id].plan}</p>
                      <AIResultSource source={plans[s.id].source} />
                    </div>
                  )}
                </div>
              )}
              {s.status === 'SCHEDULED' && (
                <form className="flex flex-col gap-2" onSubmit={(e) => {
                  e.preventDefault()
                  const selectedTime = e.currentTarget.elements.when.value
                  const selectedDate = new Date(selectedTime)
                  if (!selectedTime || Number.isNaN(selectedDate.getTime())) {
                    setError(new Error('Choose a valid session date and time.'))
                    return
                  }
                  if (selectedDate <= new Date()) {
                    setError(new Error('Choose a session time in the future.'))
                    return
                  }
                  const scheduledAt = selectedDate.toISOString()
                  setConfirmAction({
                    title: 'Save this session time?',
                    description: `Move this session to ${new Date(scheduledAt).toLocaleString()}. Both participants will see the updated time.`,
                    confirmText: 'Save new time',
                    tone: 'primary',
                    run: () => patch(s, { scheduled_at: scheduledAt }),
                  })
                }}>
                  <Field label="Reschedule">
                    <input type="datetime-local" name="when" required defaultValue={toLocalDateTimeValue(s.scheduled_at)} />
                  </Field>
                  <div className={row}>
                    <button className={btnPrimary} type="submit">Save time</button>
                    <button type="button" className={btnDanger} onClick={() => setConfirmAction({
                      title: 'Cancel this session?',
                      description: 'Cancel this teaching session for both participants. The other direction stays scheduled. If either session is already complete, cancellation is not allowed. This cannot be undone.',
                      confirmText: 'Continue to final check',
                      tone: 'danger',
                      secondConfirmText: 'CANCEL',
                      finalConfirmText: 'Cancel session',
                      run: () => act(s, 'cancel'),
                    })}>Cancel session</button>
                    <button type="button" className={btnPrimary} onClick={() => setConfirmAction({
                      title: 'Mark this session complete?',
                      description: 'Record this session as completed for both participants. Their streaks and achievements will update, and this record cannot be reversed.',
                      confirmText: 'Continue to final check',
                      tone: 'primary',
                      secondConfirmText: 'DONE',
                      finalConfirmText: 'Mark complete',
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
                          description: `Submit your ${review.rating}-star rating${review.comment.trim() ? ' and comment' : ''} for your partner. They can see this feedback, and it cannot be edited after submission.`,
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
        tone={confirmAction?.tone}
        secondConfirmText={confirmAction?.secondConfirmText}
        finalConfirmText={confirmAction?.finalConfirmText}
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
