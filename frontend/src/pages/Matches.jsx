import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error } from '../components/ui.jsx'
import { grid, muted, tagDefault } from '../components/ui.jsx'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [error, setError] = useState(null)

  const load = useCallback(() => {
    api('/recommendations/')
      .then(setMatches)
      .catch(setError)
  }, [])

  useEffect(load, [load])

  return (
    <>
      <h1>AI matches</h1>
      <p className={muted}>Ranked by semantic similarity between what you want to learn and what others teach.</p>
      <Error error={error} />
      {matches.length === 0 && <p className={muted}>No matches yet. Post a need, then reload this page.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {matches.map((match) => (
          <Card key={match.id} title={match.offer.skill.name}>
            <span className={tagDefault}>match {Math.round(match.similarity_score * 100)}%</span>
            <p>{match.offer.description}</p>
            <p className={muted}>by {match.offer.user}</p>
          </Card>
        ))}
      </div>
    </>
  )
}