import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, ConfirmActionDialog, Error, SkeletonGrid, Toast } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnTab, btnTabActive, grid, muted, row, tagDefault, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

const STATUS_TAG = { PENDING: tagWarning, ACCEPTED: tagOk, DECLINED: tagInactive, CANCELLED: tagInactive, COMPLETED: tagOk }

export default function Requests() {
  const [box, setBox] = useState('received')
  const [requests, setRequests] = useState([])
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
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current)
    setActionBusy(true)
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
      load(box)
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current)
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <>
      <h1>Swap requests</h1>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['received', 'sent'].map((tab) => (
          <button key={tab} className={box === tab ? btnTabActive : btnTab} onClick={() => setBox(tab)}>
            {tab === 'received' ? 'Received' : 'Sent'}
          </button>
        ))}
      </div>
      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice('')} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}
      {!loading && !error && requests.length === 0 && <p className={muted}>Nothing here yet.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {requests.map((r) => {
          const incoming = box === 'received'
          const other = incoming ? r.requester : r.receiver
          return (
            <Card key={r.id} title={`${r.offered_offer.skill.name} for ${r.requested_offer.skill.name}`}>
              <span className={STATUS_TAG[r.status] ?? tagDefault}>{r.status}</span>
              <p>{incoming ? 'From' : 'To'}: {other}</p>
              {r.message && <p className={muted}>"{r.message}"</p>}
              <div className={row}>
                {incoming && r.status === 'PENDING' && <>
                  <button className={btnPrimary} onClick={() => setConfirmAction({
                    title: 'Accept this swap request?',
                    description: 'This accepts the request and creates two sessions, one for each teaching direction. Review their scheduled times on the Sessions page and reschedule if needed.',
                    confirmText: 'Accept request',
                    tone: 'primary',
                    run: () => act(r, 'accept'),
                  })}>Accept</button>
                  <button className={btnDanger} onClick={() => setConfirmAction({
                    title: 'Decline this swap request?',
                    description: 'This permanently declines the request. The requester cannot accept it afterward; they would need to send a new request to try again.',
                    confirmText: 'Continue to final check',
                    tone: 'danger',
                    secondConfirmText: 'DECLINE',
                    finalConfirmText: 'Decline request',
                    run: () => act(r, 'decline'),
                  })}>Decline</button>
                </>}
                {!incoming && ['PENDING', 'ACCEPTED'].includes(r.status) &&
                  <button className={btnDanger} onClick={() => setConfirmAction({
                    title: 'Cancel this swap request?',
                    description: 'This cancels the request and any sessions that are still scheduled for both participants. Completed work cannot be cancelled, and this change cannot be undone.',
                    confirmText: 'Continue to final check',
                    tone: 'danger',
                    secondConfirmText: 'CANCEL',
                    finalConfirmText: 'Cancel request',
                    run: () => act(r, 'cancel'),
                  })}>Cancel</button>}
              </div>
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
