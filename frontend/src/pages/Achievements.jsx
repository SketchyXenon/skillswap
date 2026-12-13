
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, Error, SkeletonGrid } from '../components/ui.jsx'
import { grid, muted, tagInactive, tagOk } from '../components/ui.jsx'

const SESSION_CRITERIA = [
  'SESSION',
  'SESSIONS',
  'COMPLETED_SESSIONS'
]

export default function Achievements() {
  const [badges, setBadges] = useState([])
  const [streak, setStreak] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const fetchAchievements = async () => {
      try {
        setLoading(true)
        setError(null)

        const [badgeList, streakData] = await Promise.all([
          api('/achievements/'),
          api('/streak/')
        ])

        if (!active) return

        setBadges(Array.isArray(badgeList) ? badgeList : [])
        setStreak(streakData)
      } catch (err) {
        if (active) {
          setError(err)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    fetchAchievements()

    return () => {
      active = false
    }
  }, [])

  const earnedCount = badges.filter(
    badge => badge.earned_at
  ).length

  const totalCount = badges.length

  const progress = totalCount > 0
    ? Math.round((earnedCount / totalCount) * 100)
    : 0

  const getBadgeStatus = (badge) => {
    if (badge.earned_at) return 'earned'

    const needsSession = SESSION_CRITERIA.includes(
      badge.criteria?.toUpperCase()
    )

    return needsSession ? 'needs-session' : 'locked'
  }

  const formatCriteria = (criteria) => {
    return (criteria || 'Unknown')
      .replace(/_/g, ' ')
      .toLowerCase()
  }

  return (
    <>
      <div className="achievements-header">
        <div>
          <h1>Achievements</h1>
          <p className={muted}>
            Track your milestones and celebrate your progress.
          </p>
        </div>
      </div>

      {loading ? (
        <SkeletonGrid count={3} className="mt-4 mb-8" />
      ) : (
        <>
          {!error && (
            <div className="achievement-overview">
              <Card title="Your Progress">
                <div className="achievement-progress-info">
                  <span>
                    {earnedCount} of {totalCount} achievements earned
                  </span>
                  <strong>{progress}%</strong>
                </div>

                <div
                  className="achievement-progress-track"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="achievement-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </Card>

              <Card title="Weekly Streak">
                <div className="streak-stats">
                  <div>
                    <span className="streak-number">
                      {streak?.current_count ?? 0}
                    </span>
                    <span className={muted}>Current Weeks</span>
                  </div>

                  <div>
                    <span className="streak-number">
                      {streak?.longest_count ?? 0}
                    </span>
                    <span className={muted}>Best Streak</span>
                  </div>
                </div>

                <p className={muted}>
                  Complete at least one session every week
                  to maintain your streak.
                </p>
              </Card>
            </div>
          )}

          <Error error={error} />

          {!error && badges.length === 0 && (
            <p className={muted}>
              No achievements are available yet.
              Start completing sessions to build your progress!
            </p>
          )}

          {!error && badges.length > 0 && (
            <div className={`${grid} mt-4 mb-8`}>
              {badges.map((badge) => {
                const status = getBadgeStatus(badge)

                return (
                  <Card key={badge.id} title={badge.name}>
                    <div className="achievement-card-content">
                      <span
                        className={
                          status === 'earned'
                            ? tagOk
                            : status === 'needs-session'
                              ? 'badge-needs-session'
                              : tagInactive
                        }
                      >
                        {status === 'earned'
                          ? 'Earned'
                          : status === 'needs-session'
                            ? 'Needs Session'
                            : 'Locked'}
                      </span>

                      <p>
                        {badge.description}
                      </p>

                      <p className={muted}>
                        Criteria: {formatCriteria(badge.criteria)}
                        {' ≥ '}
                        {badge.threshold}
                      </p>

                      {status === 'earned' && badge.earned_at && (
                        <p className="achievement-earned-date">
                          Unlocked: {new Date(
                            badge.earned_at
                          ).toLocaleDateString()}
                        </p>
                      )}

                      {status === 'needs-session' && (
                        <p className="session-hint">
                          Complete a session to unlock this achievement.
                        </p>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}
