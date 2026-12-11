import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, Clock3, MapPin, Star, Users } from 'lucide-react'
import { api } from '../api.js'
import { Card, Error, Field, SkeletonBlock } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnSecondary, btnTab, btnTabActive, muted, row, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

const filters = [
  { id: 'UPCOMING', label: 'Upcoming' },
  { id: 'DONE', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled' },
  { id: 'ALL', label: 'All sessions' },
]

const dateTimeLabel = (value) => new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit',
}).format(new Date(value))

const localDateTimeValue = (value) => {
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function Sessions() {
  const [sessions, setSessions] = useState([])
  const [filter, setFilter] = useState('UPCOMING')
  const [reviewing, setReviewing] = useState(null)
  const [review, setReview] = useState({ rating: '5', comment: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setSessions(await api('/sessions/'))
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => ({
    UPCOMING: sessions.filter((session) => session.status === 'SCHEDULED').length,
    DONE: sessions.filter((session) => session.status === 'DONE').length,
    CANCELLED: sessions.filter((session) => session.status === 'CANCELLED').length,
  }), [sessions])

  const visibleSessions = useMemo(() => sessions
    .filter((session) => filter === 'ALL' || (filter === 'UPCOMING' ? session.status === 'SCHEDULED' : session.status === filter))
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)), [sessions, filter])

  const patch = async (session, body) => {
    setError(null)
    setNotice('')
    setBusyId(session.id)
    try {
      await api(`/sessions/${session.id}/`, { method: 'PATCH', body })
      setNotice('Session time updated.')
      await load()
    } catch (err) {
      setError(err)
    } finally {
      setBusyId(null)
    }
  }

  const act = async (session, action) => {
    setError(null)
    setNotice('')
    setBusyId(session.id)
    try {
      await api(`/sessions/${session.id}/${action}/`, { method: 'POST' })
      setNotice(action === 'done'
        ? 'Session marked complete. Your streak and achievements have been updated.'
        : 'Session cancelled.')
      await load()
    } catch (err) {
      setError(err)
    } finally {
      setBusyId(null)
    }
  }

  const submitReview = async (session) => {
    setError(null)
    setNotice('')
    setBusyId(session.id)
    try {
      await api('/reviews/', {
        method: 'POST',
        body: { session: session.id, rating: Number(review.rating), comment: review.comment },
      })
      setReviewing(null)
      setReview({ rating: '5', comment: '' })
      setNotice('Review submitted. Thanks for sharing feedback.')
    } catch (err) {
      setError(err)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl pb-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 mt-0 text-sm font-bold uppercase tracking-[0.12em] text-accent">Learn together</p>
          <h1 className="m-0 text-[clamp(1.8rem,4vw,2.5rem)] font-extrabold tracking-tight">Your sessions</h1>
          <p className={`mb-0 mt-2 max-w-2xl ${muted}`}>Keep your skill swaps moving. Each accepted request creates a session in both teaching directions.</p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-card px-4 py-3 shadow-card">
          <CalendarDays size={20} className="text-accent" aria-hidden="true" />
          <span className="text-sm font-semibold text-ink">{counts.UPCOMING} upcoming</span>
        </div>
      </header>

      <Error error={error} />
      {notice && <p className="mb-5 rounded-xl border border-success-ink/20 bg-success px-4 py-3 font-medium text-success-ink" role="status">{notice}</p>}

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: 'Upcoming', count: counts.UPCOMING, icon: CalendarDays, color: 'text-accent', tone: 'bg-accent-soft dark:bg-accent/15' },
          { label: 'Completed', count: counts.DONE, icon: Check, color: 'text-success-ink', tone: 'bg-success' },
          { label: 'Cancelled', count: counts.CANCELLED, icon: Clock3, color: 'text-muted', tone: 'bg-line' },
        ].map(({ label, count, icon: Icon, color, tone }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-card">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone} ${color}`}><Icon size={19} aria-hidden="true" /></span>
            <div><p className="m-0 text-2xl font-extrabold leading-none text-ink">{count}</p><p className={`mb-0 mt-1 text-sm ${muted}`}>{label}</p></div>
          </div>
        ))}
      </section>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter sessions">
        {filters.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? btnTabActive : btnTab} onClick={() => setFilter(id)}>
            {label}{id !== 'ALL' && <span className="ml-1.5 opacity-75">{counts[id]}</span>}
          </button>
        ))}
      </div>

      {loading ? (
        <section className="grid gap-4 lg:grid-cols-2" aria-label="Loading sessions" aria-busy="true">
          {[0, 1].map((item) => (
            <div key={item} className="space-y-4 rounded-2xl border border-line bg-card p-5">
              <div className="flex items-center justify-between gap-3"><SkeletonBlock className="h-6 w-2/3" /><SkeletonBlock className="h-6 w-20 rounded-full" /></div>
              <SkeletonBlock className="h-4 w-1/2" />
              <SkeletonBlock className="h-24 w-full rounded-xl" />
              <div className="flex gap-2"><SkeletonBlock className="h-10 w-36 rounded-lg" /><SkeletonBlock className="h-10 w-32 rounded-lg" /></div>
            </div>
          ))}
        </section>
      ) : visibleSessions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-card px-6 py-12 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent dark:bg-accent/15"><CalendarDays size={25} aria-hidden="true" /></span>
          <h2 className="m-0 text-xl font-bold text-ink">{filter === 'UPCOMING' ? 'No upcoming sessions' : 'No sessions in this view'}</h2>
          <p className={`mx-auto mb-0 mt-2 max-w-md ${muted}`}>{filter === 'UPCOMING' ? 'When a swap request is accepted, your sessions will appear here. You can set a time that works for both of you.' : 'Try another filter to see your sessions.'}</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleSessions.map((session) => {
            const swap = session.swap_request
            const requesterTeaches = session.direction === 'REQUESTER_TEACHES'
            const teacher = requesterTeaches ? swap.requester : swap.receiver
            const learner = requesterTeaches ? swap.receiver : swap.requester
            const skill = requesterTeaches ? swap.offered_offer.skill.name : swap.requested_offer.skill.name
            const statusTag = session.status === 'DONE' ? tagOk : session.status === 'CANCELLED' ? tagInactive : tagWarning
            const busy = busyId === session.id

            return (
              <Card key={session.id} className="rounded-2xl p-0" >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div><p className="mb-1 mt-0 text-xs font-bold uppercase tracking-[0.1em] text-accent">Skill exchange</p><h2 className="m-0 text-lg font-bold text-ink">{skill}</h2></div>
                  <span className={statusTag}>{session.status === 'DONE' ? 'Completed' : session.status === 'CANCELLED' ? 'Cancelled' : 'Scheduled'}</span>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Users size={17} className="text-muted" aria-hidden="true" />
                    <span className="font-semibold text-ink">{teacher}</span><span className={muted}>teaches</span><span className="font-semibold text-ink">{learner}</span>
                  </div>
                  <div className="grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5"><CalendarDays size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">Date and time</p><p className="mb-0 mt-1 text-sm font-semibold text-ink">{dateTimeLabel(session.scheduled_at)}</p></div></div>
                    <div className="flex items-start gap-2.5"><Clock3 size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">Length</p><p className="mb-0 mt-1 text-sm font-semibold text-ink">{session.duration_mins} minutes</p></div></div>
                    {session.location && <div className="flex items-start gap-2.5 sm:col-span-2"><MapPin size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">Where</p><p className="mb-0 mt-1 break-words text-sm font-semibold text-ink">{session.location}</p></div></div>}
                  </div>

                  {session.status === 'SCHEDULED' && (
                    <div className="space-y-3">
                      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); patch(session, { scheduled_at: new Date(event.currentTarget.elements.when.value).toISOString() }) }}>
                        <Field className="min-w-[min(100%,14rem)] flex-1 text-sm text-muted" label="Change session time">
                          <input type="datetime-local" name="when" required defaultValue={localDateTimeValue(session.scheduled_at)} />
                        </Field>
                        <button className={btnSecondary} type="submit" disabled={busy}>Save time</button>
                      </form>
                      <div className={row}>
                        <button className={btnPrimary} type="button" disabled={busy} onClick={() => act(session, 'done')}>Mark complete</button>
                        <button className={btnDanger} type="button" disabled={busy} onClick={() => act(session, 'cancel')}>Cancel session</button>
                      </div>
                    </div>
                  )}

                  {session.status === 'DONE' && (reviewing === session.id ? (
                    <form className="space-y-3 rounded-xl border border-line p-4" onSubmit={(event) => { event.preventDefault(); submitReview(session) }}>
                      <h3 className="m-0 flex items-center gap-2 font-bold text-ink"><Star size={17} className="text-amber-500" aria-hidden="true" />Review your partner</h3>
                      <Field label="Your rating">
                        <select value={review.rating} onChange={(event) => setReview({ ...review, rating: event.target.value })}>
                          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}
                        </select>
                      </Field>
                      <Field label="Comment (optional)"><textarea rows={3} maxLength={500} value={review.comment} onChange={(event) => setReview({ ...review, comment: event.target.value })} placeholder="What went well?" /></Field>
                      <div className={row}>
                        <button className={btnPrimary} type="submit" disabled={busy}>Submit review</button>
                        <button className={btnSecondary} type="button" onClick={() => setReviewing(null)}>Close</button>
                      </div>
                    </form>
                  ) : <button className={btnSecondary} type="button" onClick={() => setReviewing(session.id)}><span className="inline-flex items-center gap-2"><Star size={16} aria-hidden="true" />Review your partner</span></button>)}

                  {session.status === 'CANCELLED' && <p className={`m-0 text-sm ${muted}`}>This session was cancelled.</p>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
