import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, ConfirmActionDialog, Error } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnTab, btnTabActive, grid, muted, row, tagDefault, tagInactive, tagOk, tagWarning } from '../components/ui.jsx'

const STATUS_TAG = { PENDING: tagWarning, ACCEPTED: tagOk, DECLINED: tagInactive, CANCELLED: tagInactive, COMPLETED: tagOk }

export default function Requests() {
  const [box, setBox] = useState('received')
  const [requests, setRequests] = useState([])
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)

  const load = useCallback(async (activeBox) => {
    setError(null)
    try {
      setRequests(await api(`/swap-requests/?box=${activeBox}`))
    } catch (err) {
      setError(err)
    }
  }, [])

  useEffect(() => { load(box) }, [box, load])

  const act = async (request, action) => {
    setError(null)
    try {
      await api(`/swap-requests/${request.id}/${action}/`, { method: 'POST', confirmed: true })
      setNotice(action === 'accept' ? 'Request accepted. Two sessions were created.' : `Request ${action}ed.`)
      load(box)
    } catch (err) {
      setError(err)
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
      {notice && <p className={muted}>{notice}</p>}
      {requests.length === 0 && <p className={muted}>Nothing here yet.</p>}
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
                    description: 'Accepting creates two sessions, one for each teaching direction.',
                    confirmText: 'Accept request',
                    run: () => act(r, 'accept'),
                  })}>Accept</button>
                  <button className={btnDanger} onClick={() => setConfirmAction({
                    title: 'Decline this swap request?',
                    description: 'The requester will no longer be able to accept this request.',
                    confirmText: 'Decline request',
                    run: () => act(r, 'decline'),
                  })}>Decline</button>
                </>}
                {!incoming && ['PENDING', 'ACCEPTED'].includes(r.status) &&
                  <button className={btnDanger} onClick={() => setConfirmAction({
                    title: 'Cancel this swap request?',
                    description: 'The request and any scheduled sessions will be cancelled for both participants.',
                    confirmText: 'Cancel request',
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
