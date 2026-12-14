import { useCallback, useEffect, useState } from 'react'
import { ArrowLeftRight, Inbox } from 'lucide-react'
import { api } from '../api.js'
import { ConfirmActionDialog, Error, SkeletonGrid, Toast } from '../components/ui.jsx'

const STATUS = {
  PENDING: { tag: 'bg-amber-100 text-amber-800', step: 1 },
  ACCEPTED: { tag: 'bg-green-100 text-green-800', step: 3, label: 'Accepted' },
  COMPLETED: { tag: 'bg-green-100 text-green-800', step: 4, label: 'Completed' },
  DECLINED: { tag: 'bg-slate-200 text-slate-600', step: 0, label: 'Declined' },
  CANCELLED: { tag: 'bg-slate-200 text-slate-600', step: 0, label: 'Cancelled' },
}

const STEPS = ['Requested', 'Accepted', 'Sessions set', 'Completed']

const OPEN_ORDER = { PENDING: 0, ACCEPTED: 1 }

const ABOUT = {
  received: 'Received: requests other students sent to you. Accept one to create two sessions (one for each teaching direction), or decline it to close it.',
  sent: 'Sent: requests you sent to other students. Track their status here, or cancel a pending or accepted swap, which also cancels its scheduled sessions.',
}

const btnBase = 'min-h-12 cursor-pointer rounded-[10px] border-0 px-7 text-sm font-bold text-white transition-colors active:translate-y-1 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60'
const btnBlue = `${btnBase} bg-blue-600 shadow-[0_4px_0_#1d4ed8] hover:bg-blue-700`
const btnRed = `${btnBase} bg-red-600 shadow-[0_4px_0_#b91c1c] hover:bg-red-700`

const initialOf = (name) => String(name).charAt(0).toUpperCase()

const skillsFor = (request, incoming) => {
  const offered = request.offered_offer.skill.name
  const requested = request.requested_offer.skill.name
  return incoming ? { learn: offered, teach: requested } : { learn: requested, teach: offered }
}

function SwapDetail({ request, incoming, onAccept, onDecline, onCancel }) {
  const { status, message } = request
  const other = incoming ? request.requester : request.receiver
  const { learn, teach } = skillsFor(request, incoming)
  const step = STATUS[status]?.step ?? 0

  const headline = status === 'PENDING'
    ? (incoming ? 'Needs your reply' : 'Awaiting reply')
    : STATUS[status]?.label ?? status

  const note = {
    PENDING: incoming ? 'Accepting creates two sessions, one for each teaching direction.' : `Waiting for ${other} to reply.`,
    ACCEPTED: 'Two sessions were created. Check their times on the Sessions page.',
    COMPLETED: 'This swap is complete.',
    DECLINED: 'This request was declined and is closed.',
    CANCELLED: 'This request was cancelled and is closed.',
  }[status]

  const canRespond = incoming && status === 'PENDING'
  const canCancel = !incoming && ['PENDING', 'ACCEPTED'].includes(status)
  const skillBox = 'min-w-0 flex-[1_1_190px] rounded-2xl border border-white/20 bg-white/10 p-4'

  return (
    <section className="min-w-0 overflow-hidden rounded-[18px] border border-slate-200 bg-white text-slate-900 shadow-xl shadow-slate-900/5">
      <div className="bg-[linear-gradient(120deg,#081a2a_0%,#0f3f5f_60%,#081a2a_100%)] p-6 text-white">
        <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold">{headline}</span>
        <h2 className="mt-3 mb-5 text-2xl font-extrabold text-white">
          {incoming ? `${other} wants to swap with you` : `Your swap request to ${other}`}
        </h2>

        <div className="flex flex-wrap items-stretch justify-center gap-3">
          <div className={skillBox}>
            <div className="text-xs text-slate-300">You learn</div>
            <div className="mt-1.5 mb-3 text-lg font-extrabold">{learn}</div>
            <div className="flex items-center gap-2 text-xs">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/20 font-bold">{initialOf(other)}</span>
              from {other}
            </div>
          </div>
          <div className="flex size-14 shrink-0 items-center justify-center self-center rounded-full bg-white text-blue-700 ring-8 ring-white/15">
            <ArrowLeftRight size={26} aria-hidden="true" />
          </div>
          <div className={skillBox}>
            <div className="text-xs text-slate-300">You teach</div>
            <div className="mt-1.5 mb-3 text-lg font-extrabold">{teach}</div>
            <div className="flex items-center gap-2 text-xs">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-600 font-bold">Y</span>
              to {other}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-6">
        {message && (
          <div>
            <div className="mb-2 text-xs font-bold text-slate-500">{incoming ? `Message from ${other}` : 'Your message'}</div>
            <p className="m-0 rounded-2xl rounded-tl bg-blue-50 px-4 py-3.5 text-sm leading-relaxed break-words">"{message}"</p>
          </div>
        )}

        {step > 0 && (
          <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0">
            {STEPS.map((label, index) => (
              <li key={label} className={`text-xs ${index < step ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                <div className={`mb-2 h-1.5 rounded-full ${index < step ? 'bg-blue-600' : 'bg-slate-200'}`} />
                {label}
              </li>
            ))}
          </ol>
        )}

        <div className="border-t border-slate-200 pt-4">
          <p className="m-0 text-[13px] leading-relaxed text-slate-500">{note}</p>
          {(canRespond || canCancel) && (
            <div className="mt-3 flex flex-wrap gap-2.5 pb-1">
              {canRespond && <>
                <button type="button" className={`${btnBlue} flex-[1_1_200px]`} onClick={onAccept}>Accept swap</button>
                <button type="button" className={btnRed} onClick={onDecline}>Decline</button>
              </>}
              {canCancel && <button type="button" className={btnRed} onClick={onCancel}>Cancel request</button>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default function Requests() {
  const [box, setBox] = useState('received')
  const [requests, setRequests] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)

  const load = useCallback(async (activeBox) => {
    setError(null)
    setLoading(true)
    try {
      setRequests(await api(`/swap-requests/?box=${activeBox}`))
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(box) }, [box, load])

  const act = async (request, action) => {
    if (actionBusy) return
    setActionBusy(true)
    setConfirmAction((current) => current ? { ...current, inlineError: '' } : current)
    setError(null)
    try {
      const confirmationPhrase = action === 'decline' ? 'DECLINE' : action === 'cancel' ? 'CANCEL' : undefined
      await api(`/swap-requests/${request.id}/${action}/`, {
        method: 'POST',
        body: confirmationPhrase ? { confirmation_phrase: confirmationPhrase } : undefined,
        confirmed: true,
      })
      const successMessages = {
        accept: 'Request accepted. Two sessions were created; review their times on the Sessions page.',
        decline: 'Request declined. It can no longer be accepted.',
        cancel: 'Request cancelled. Any scheduled sessions in this swap were cancelled too.',
      }
      setNotice(successMessages[action])
      setConfirmAction(null)
      if (action !== 'accept') setSelectedId(null)
      load(box)
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current)
    } finally {
      setActionBusy(false)
    }
  }

  const changeBox = (nextBox) => {
    setSelectedId(null)
    setBox(nextBox)
  }

  const incoming = box === 'received'
  
  const openRequests = requests
    .filter((r) => r.status in OPEN_ORDER)
    .sort((a, b) => OPEN_ORDER[a.status] - OPEN_ORDER[b.status])
  const history = requests.filter((r) => !(r.status in OPEN_ORDER))
  const selected = openRequests.find((r) => r.id === selectedId) ?? openRequests[0]
  const waiting = openRequests.filter((r) => r.status === 'PENDING').length

  const confirmAccept = () => setConfirmAction({
    title: 'Accept this swap request?',
    description: 'This accepts the request and creates two sessions, one for each teaching direction. Review their scheduled times on the Sessions page and reschedule if needed.',
    confirmText: 'Accept request',
    tone: 'primary',
    run: () => act(selected, 'accept'),
  })

  const confirmDecline = () => setConfirmAction({
    title: 'Decline this swap request?',
    description: 'This permanently declines the request. The requester cannot accept it afterward; they would need to send a new request to try again.',
    confirmText: 'Continue to final check',
    tone: 'danger',
    secondConfirmText: 'DECLINE',
    finalConfirmText: 'Decline request',
    run: () => act(selected, 'decline'),
  })

  const confirmCancel = () => setConfirmAction({
    title: 'Cancel this swap request?',
    description: 'This cancels the request and any sessions that are still scheduled for both participants. Completed work cannot be cancelled, and this change cannot be undone.',
    confirmText: 'Continue to final check',
    tone: 'danger',
    secondConfirmText: 'CANCEL',
    finalConfirmText: 'Cancel request',
    run: () => act(selected, 'cancel'),
  })

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0">Swap requests</h1>
          {!loading && !error && requests.length > 0 && (
            <p className="mt-2.5 mb-0 text-sm text-slate-500">
              {waiting} waiting for {incoming ? 'your reply' : 'a reply'}
            </p>
          )}
        </div>

        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {['received', 'sent'].map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={box === tab}
              className={`min-h-11 cursor-pointer rounded-[9px] border-0 px-6 text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${box === tab ? 'bg-blue-600 text-white shadow-[0_3px_0_#1d4ed8]' : 'bg-white text-slate-700'}`}
              onClick={() => changeBox(tab)}
            >
              {tab === 'received' ? 'Received' : 'Sent'}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-slate-500">
        {ABOUT[box]}
      </p>

      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice('')} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}

      {!loading && !error && !selected && (
        <div className="mt-4 mb-8 flex flex-col items-center gap-3.5 rounded-[18px] border border-slate-200 bg-white px-6 py-[72px] text-center text-slate-900 shadow-xl shadow-slate-900/5">
          <span className="flex size-[88px] items-center justify-center rounded-full bg-blue-100 text-blue-600 ring-[14px] ring-blue-50">
            <Inbox size={38} aria-hidden="true" />
          </span>
          <h2 className="mt-3 mb-0 text-[22px] font-extrabold">{history.length ? 'No open requests' : 'Nothing here yet'}</h2>
          <p className="m-0 max-w-sm text-sm leading-relaxed text-slate-500">
            {incoming
              ? 'When another student asks to swap skills with you, their request will show up here.'
              : 'Requests you send to other students will show up here.'}
          </p>
        </div>
      )}

      {!loading && selected && (
        <div className="mt-4 mb-8 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <SwapDetail
            request={selected}
            incoming={incoming}
            onAccept={confirmAccept}
            onDecline={confirmDecline}
            onCancel={confirmCancel}
          />

          <div className="flex min-w-0 flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 border-b-2 border-slate-200 px-1 pb-1.5">
              <h2 className="m-0 text-base font-extrabold">{incoming ? 'Received requests' : 'Sent requests'}</h2>
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700">{openRequests.length}</span>
            </div>
            {openRequests.map((r) => {
              const other = incoming ? r.requester : r.receiver
              const active = r.id === selected.id
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(r.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 text-left text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${active ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">{initialOf(other)}</span>
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    <span className="text-sm font-extrabold">{skillsFor(r, incoming).learn}</span>
                    <span className="text-xs text-slate-500">{other}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS[r.status]?.tag ?? 'bg-slate-200 text-slate-600'}`}>{r.status}</span>
                  </span>
                </button>
              )
            })}
            {openRequests.length === 1 && (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 px-4 py-7 text-center">
                <div className="text-sm font-extrabold">No other requests</div>
                <p className="mt-1.5 mb-0 text-xs leading-relaxed text-slate-500">
                  {incoming ? 'New requests from other students will be listed here.' : 'Other requests you send will be listed here.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && history.length > 0 && (
        <section className="mt-2 mb-8">
          <div className="flex items-center justify-between gap-2 border-b-2 border-slate-200 px-1 pb-1.5">
            <h2 className="m-0 text-base font-extrabold">History</h2>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-600">{history.length}</span>
          </div>
          <ul className="m-0 mt-2.5 list-none overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900">
            {history.map((r) => {
              const other = incoming ? r.requester : r.receiver
              const { learn, teach } = skillsFor(r, incoming)
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600">{initialOf(other)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{learn} for {teach}</span>
                    <span className="block text-xs text-slate-500">{other}</span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS[r.status]?.tag ?? 'bg-slate-200 text-slate-600'}`}>{r.status}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        tone={confirmAction?.tone}
        secondConfirmText={confirmAction?.secondConfirmText}
        finalConfirmText={confirmAction?.finalConfirmText}
        inlineError={confirmAction?.inlineError}
        confirmDisabled={actionBusy}
        cancelDisabled={actionBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          confirmAction?.run?.()
        }}
      />
    </>
  )
}
