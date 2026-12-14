import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid, Toast } from '../components/ui.jsx'
import { btnPrimary, btnSecondary, grid, muted, tagDefault } from '../components/ui.jsx'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [explanations, setExplanations] = useState({})
  const [expandedId, setExpandedId] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [explanationErrors, setExplanationErrors] = useState({})
  const { status: aiStatus } = useAIStatus()

  const [myOffers, setMyOffers] = useState([])
  const [requestingId, setRequestingId] = useState(null) 
  const [requestForm, setRequestForm] = useState({ offered_offer: '', message: '' })
  const [sendingId, setSendingId] = useState(null)
  const [requestErrors, setRequestErrors] = useState({})
  const [sentIds, setSentIds] = useState([])
  const [notice, setNotice] = useState('')
  const [pendingRequestId, setPendingRequestId] = useState(null)

  const load = useCallback(() => {
    Promise.all([api('/recommendations/'), api('/offers/?mine=1')])
      .then(([matchList, offerList]) => { setMatches(matchList); setMyOffers(offerList.filter((o) => o.is_active)) })
      .catch(setError)
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const explainMatch = async (offerId) => {
    if (loadingId === offerId) return
    if (explanations[offerId]) {
      setExpandedId((current) => current === offerId ? null : offerId)
      return
    }
    setLoadingId(offerId)
    setExplanationErrors((current) => ({ ...current, [offerId]: null }))
    try {
      const result = await api(`/ai/recommendations/${offerId}/explanation/`)
      setExplanations((current) => ({ ...current, [offerId]: result }))
      setExpandedId(offerId)
    } catch (err) {
      setExplanationErrors((current) => ({ ...current, [offerId]: err }))
    } finally {
      setLoadingId(null)
    }
  }

  const openRequestForm = (offerId) => {
    setNotice('')
    setRequestErrors((current) => ({ ...current, [offerId]: null }))
    setRequestForm({ offered_offer: myOffers[0] ? String(myOffers[0].id) : '', message: '' })
    setRequestingId((current) => current === offerId ? null : offerId)
  }

  const sendRequest = (event, requestedOfferId) => {
    event.preventDefault()
    if (sendingId) return
    setPendingRequestId(requestedOfferId)
  }

  const performSendRequest = async () => {
    const requestedOfferId = pendingRequestId
    if (!requestedOfferId || sendingId) return
    setSendingId(requestedOfferId)
    setRequestErrors((current) => ({ ...current, [requestedOfferId]: null }))
    try {
      await api('/swap-requests/', {
        method: 'POST',
        body: {
          offered_offer_id: Number(requestForm.offered_offer),
          requested_offer_id: requestedOfferId,
          message: requestForm.message,
        },
        confirmed: true,
      })
      setSentIds((current) => [...current, requestedOfferId])
      setRequestingId(null)
      setPendingRequestId(null)
      setNotice('Swap request sent. Check the Sent tab on the Requests page.')
    } catch (err) {
      setRequestErrors((current) => ({ ...current, [requestedOfferId]: err }))
    } finally {
      setSendingId(null)
    }
  }

  return (
    <>
      <h1>AI matches</h1>
      <p className={muted}>Ranked by similarity between your learning needs and other students’ offers.</p>
      <AIStatusNotice matching />
      <p className={`${muted} text-sm`}>The similarity score compares listing text. It is not a probability that a swap will succeed.</p>
      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice('')} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}
      {!loading && !error && matches.length === 0 && <p className={muted}>No matches yet. Post a need, then reload this page.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {matches.map((match) => (
          <Card key={match.id} title={match.offer.skill.name}>
            <span className={tagDefault}>text similarity {Math.round(match.similarity_score * 100)}%</span>
            <p>{match.offer.description}</p>
            <p className={muted}>by {match.offer.user}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={btnPrimary}
                disabled={sentIds.includes(match.offer.id)}
                onClick={() => openRequestForm(match.offer.id)}
              >
                {sentIds.includes(match.offer.id)
                  ? 'Request sent'
                  : requestingId === match.offer.id ? 'Close' : 'Request swap'}
              </button>
              <button
                type="button"
                className={btnSecondary}
                aria-expanded={expandedId === match.offer.id}
                disabled={loadingId === match.offer.id || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)}
                onClick={() => explainMatch(match.offer.id)}
              >
                {loadingId === match.offer.id
                  ? 'Explaining…'
                  : expandedId === match.offer.id ? 'Hide explanation' : 'Explain this match'}
              </button>
            </div>
            {requestingId === match.offer.id && (
              <form onSubmit={(e) => sendRequest(e, match.offer.id)} className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                {myOffers.length === 0 ? (
                  <p className={`${muted} mb-0`}>
                    A swap needs something to give back. Post an offer on the Offers page first, then come back here.
                  </p>
                ) : (
                  <>
                    <Field label="What will you teach in return?">
                      <select
                        required
                        value={requestForm.offered_offer}
                        onChange={(e) => setRequestForm({ ...requestForm, offered_offer: e.target.value })}
                      >
                        {myOffers.map((o) => <option key={o.id} value={o.id}>{o.skill.name}</option>)}
                      </select>
                    </Field>
                    <Field label="Message (optional)">
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={requestForm.message}
                        onChange={(e) => setRequestForm({ ...requestForm, message: e.target.value })}
                        placeholder="Hi! I'd love to swap skills with you."
                      />
                    </Field>
                    <div>
                      <button className={btnPrimary} type="submit" disabled={sendingId === match.offer.id}>
                        {sendingId === match.offer.id ? 'Sending…' : 'Send request'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
            {explanationErrors[match.offer.id] && <Error error={explanationErrors[match.offer.id]} className="mt-3" />}
            {expandedId === match.offer.id && explanations[match.offer.id] && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="mb-0 mt-0 leading-relaxed">{explanations[match.offer.id].explanation}</p>
                <AIResultSource source={explanations[match.offer.id].source} />
              </div>
            )}
          </Card>
        ))}
      </div>
      <ConfirmActionDialog
        open={Boolean(pendingRequestId)}
        title="Send this swap request?"
        description="Your selected offer and message will be sent to the other member. They can accept or decline from Swap requests."
        confirmText="Send request"
        tone="primary"
        inlineError={pendingRequestId ? requestErrors[pendingRequestId]?.message : ""}
        confirmDisabled={Boolean(sendingId)}
        cancelDisabled={Boolean(sendingId)}
        onCancel={() => {
          if (pendingRequestId) {
            setRequestErrors((current) => ({ ...current, [pendingRequestId]: null }))
          }
          setPendingRequestId(null)
        }}
        onConfirm={performSendRequest}
      />
    </>
  )
}
