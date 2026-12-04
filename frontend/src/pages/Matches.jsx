import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error } from '../components/ui.jsx'
import SwapRequestForm from '../components/SwapRequestForm.jsx'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [mine, setMine] = useState([])
  const [requesting, setRequesting] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  const load = useCallback(() => {
    Promise.all([api('/recommendations/'), api('/offers/?mine=1')])
      .then(([recommendations, own]) => { setMatches(recommendations); setMine(own.filter((o) => o.is_active)) })
      .catch(setError)
  }, [])

  useEffect(load, [load])

  return (
    <>
      <h1>AI matches</h1>
      <p className="muted">Ranked by semantic similarity between what you want to learn and what others teach.</p>
      <Error error={error} />
      {notice && <p className="muted">{notice}</p>}
      {matches.length === 0 && <p className="muted">No matches yet. Post a need, then reload this page.</p>}
      <div className="grid">
        {matches.map((match) => (
          <Card key={match.id} title={match.offer.skill.name}>
            <span className="tag">match {Math.round(match.similarity_score * 100)}%</span>
            <p>{match.offer.description}</p>
            <p className="muted">by {match.offer.user}</p>
            {requesting?.id === match.offer.id
              ? <SwapRequestForm offer={match.offer} myOffers={mine}
                  onDone={() => { setRequesting(null); setNotice('Swap request sent.') }}
                  onCancel={() => setRequesting(null)} />
              : <button onClick={() => setRequesting(match.offer)}>Request swap</button>}
          </Card>
        ))}
      </div>
    </>
  )
}
