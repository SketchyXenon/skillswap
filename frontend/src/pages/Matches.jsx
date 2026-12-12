import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, Error, SkeletonGrid } from '../components/ui.jsx'
import { btnSecondary, grid, muted, tagDefault } from '../components/ui.jsx'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [explanations, setExplanations] = useState({})
  const [expandedId, setExpandedId] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [explanationErrors, setExplanationErrors] = useState({})
  const { status: aiStatus } = useAIStatus()

  const load = useCallback(() => {
    api('/recommendations/')
      .then(setMatches)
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

  return (
    <>
      <h1>AI matches</h1>
      <p className={muted}>Ranked by similarity between your learning needs and other students’ offers.</p>
      <AIStatusNotice matching />
      <p className={`${muted} text-sm`}>The similarity score compares listing text. It is not a probability that a swap will succeed.</p>
      <Error error={error} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}
      {!loading && !error && matches.length === 0 && <p className={muted}>No matches yet. Post a need, then reload this page.</p>}
      <div className={`${grid} mt-4 mb-8`}>
        {matches.map((match) => (
          <Card key={match.id} title={match.offer.skill.name}>
            <span className={tagDefault}>text similarity {Math.round(match.similarity_score * 100)}%</span>
            <p>{match.offer.description}</p>
            <p className={muted}>by {match.offer.user}</p>
            <button
              type="button"
              className={btnSecondary}
              disabled={loadingId === match.offer.id || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)}
              onClick={() => explainMatch(match.offer.id)}
            >
              {loadingId === match.offer.id
                ? 'Explaining…'
                : expandedId === match.offer.id ? 'Hide explanation' : 'Explain this match'}
            </button>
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
    </>
  )
}
