import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error } from '../components/ui.jsx'

const STATUS_TAG = { PENDING: 'tag', ACCEPTED: 'tag ok', DECLINED: 'tag inactive', CANCELLED: 'tag inactive', COMPLETED: 'tag ok' }

export default function Requests() {
  const [box, setBox] = useState('received')
  const [requests, setRequests] = useState([])
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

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
      await api(`/swap-requests/${request.id}/${action}/`, { method: 'POST' })
      setNotice(action === 'accept' ? 'Request accepted. Two sessions were created.' : `Request ${action}ed.`)
      load(box)
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1>Swap requests</h1>
      <div className="row tabs">
        {['received', 'sent'].map((tab) => (
          <button key={tab} className={box === tab ? 'active' : ''} onClick={() => setBox(tab)}>
            {tab === 'received' ? 'Received' : 'Sent'}
          </button>
        ))}
      </div>
      <Error error={error} />
      {notice && <p className="muted">{notice}</p>}
      {requests.length === 0 && <p className="muted">Nothing here yet.</p>}
      <div className="grid">
        {requests.map((r) => {
          const incoming = box === 'received'
          const other = incoming ? r.requester : r.receiver
          return (
            <Card key={r.id} title={`${r.offered_offer.skill.name} for ${r.requested_offer.skill.name}`}>
              <span className={STATUS_TAG[r.status] ?? 'tag'}>{r.status}</span>
              <p>{incoming ? 'From' : 'To'}: {other}</p>
              {r.message && <p className="muted">"{r.message}"</p>}
              <div className="row">
                {incoming && r.status === 'PENDING' && <>
                  <button onClick={() => act(r, 'accept')}>Accept</button>
                  <button className="danger" onClick={() => act(r, 'decline')}>Decline</button>
                </>}
                {!incoming && ['PENDING', 'ACCEPTED'].includes(r.status) &&
                  <button className="danger" onClick={() => act(r, 'cancel')}>Cancel</button>}
              </div>
            </Card>
          )
        })}
      </div>
    </>
  )
}
