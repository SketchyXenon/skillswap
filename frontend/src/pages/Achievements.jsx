import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error } from '../components/ui.jsx'
import { grid, muted, tagInactive, tagOk } from '../components/ui.jsx'

export default function Achievements() {
  const [badges, setBadges] = useState([])
  const [streak, setStreak] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([api('/achievements/'), api('/streak/')])
      .then(([badgeList, streakData]) => { setBadges(badgeList); setStreak(streakData) })
      .catch(setError)
  }, [])

  return (
    <>
      <h1>Achievements</h1>
      <p className={muted}>
        Streak: {streak?.current_count ?? 0} current weeks, {streak?.longest_count ?? 0} best.
        Complete at least one session per week to keep the streak alive.
      </p>
      <Error error={error} />
      <div className={`${grid} mt-4 mb-8`}>
        {badges.map((badge) => (
          <Card key={badge.id} title={badge.name}>
            <span className={badge.earned_at ? tagOk : tagInactive}>
              {badge.earned_at ? 'Earned' : 'Locked'}
            </span>
            <p>{badge.description}</p>
            <p className={muted}>Criteria: {badge.criteria.replace('_', ' ').toLowerCase()} &gt;= {badge.threshold}</p>
          </Card>
        ))}
      </div>
    </>
  )
}
