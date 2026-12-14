import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trophy } from "lucide-react";
import { api } from "../api.js";
import {
  Card,
  Error,
  SkeletonGrid,
  btnSecondary,
  cardBox,
  grid,
  muted,
} from "../components/ui.jsx";

const SESSION_CRITERIA = new Set([
  "SESSION",
  "SESSIONS",
  "COMPLETED_SESSIONS",
  "FIRST_SESSION",
  "SWAP",
  "SWAPS",
  "COMPLETED_SWAP",
  "COMPLETED_SWAPS",
  "FIRST_SWAP",
]);

const achievementCardHover =
  "transition duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:bg-card/90";

const achievementStatusText = (status) =>
  status === "earned"
    ? "text-xs font-medium text-ink"
    : `text-xs ${muted}`;

function normalizeBadges(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.achievements)) return data.achievements;
  return [];
}

function isBadgeEarned(badge) {
  return Boolean(badge?.earned_at || badge?.earned || badge?.unlocked);
}

export default function Achievements() {
  const [badges, setBadges] = useState([]);
  const [streak, setStreak] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAchievements = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [badgeList, streakData] = await Promise.all([
        api("/achievements/"),
        api("/streak/"),
      ]);
      setBadges(normalizeBadges(badgeList));
      setStreak(streakData ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [badgeList, streakData] = await Promise.all([
          api("/achievements/"),
          api("/streak/"),
        ]);
        if (!active) return;
        setBadges(normalizeBadges(badgeList));
        setStreak(streakData ?? null);
      } catch (err) {
        if (!active) return;
        setError(err);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const earnedCount = badges.filter(isBadgeEarned).length;
  const totalCount = badges.length;
  const progress =
    totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0;

  const getBadgeStatus = (badge) => {
    if (isBadgeEarned(badge)) return "earned";

    const normalizedCriteria = String(badge?.criteria ?? "").toUpperCase();
    const needsSession =
      SESSION_CRITERIA.has(normalizedCriteria) ||
      normalizedCriteria.includes("SESSION") ||
      normalizedCriteria.includes("SWAP");

    return needsSession ? "needs-session" : "locked";
  };

  const formatCriteria = (criteria) =>
    (criteria || "Unknown").replace(/_/g, " ").toLowerCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight text-ink">
            Achievements
          </h1>
          <p className={`${muted} mt-1 mb-0 text-sm`}>
            Completed milestones and weekly session streaks.
          </p>
        </div>

        <button
          type="button"
          className={`${btnSecondary} inline-flex items-center gap-1.5`}
          disabled={loading || refreshing}
          onClick={() => fetchAchievements({ isRefresh: true })}
        >
          <RefreshCw
            size={14}
            className={refreshing ? "animate-spin" : ""}
            aria-hidden="true"
          />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {loading ? (
        <SkeletonGrid count={3} className="mb-8" />
      ) : (
        <>
          {!error && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card title="Progress" className="achievement-highlight-card">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-ink">
                    {earnedCount} of {totalCount} earned
                  </span>
                  <span className="font-semibold text-ink">{progress}%</span>
                </div>

                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-line"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </Card>

              <Card title="Weekly Streak" className="achievement-highlight-card">
                <div className="flex items-baseline gap-6">
                  <div>
                    <span className="text-2xl font-bold text-ink">
                      {streak?.current_count ?? 0}
                    </span>
                    <span className={`${muted} ml-1.5 text-xs`}>current</span>
                  </div>
                  <div>
                    <span className="text-2xl font-bold text-ink">
                      {streak?.longest_count ?? 0}
                    </span>
                    <span className={`${muted} ml-1.5 text-xs`}>best</span>
                  </div>
                </div>
                <p className={`${muted} mt-2 mb-0 text-xs`}>
                  Complete at least one session per week to keep your streak.
                </p>
              </Card>
            </div>
          )}

          <Error error={error} />

          {!error && badges.length === 0 && (
            <div className={`${cardBox} p-6 text-center`}>
              <p className={`${muted} m-0 text-sm`}>
                No achievements available yet.
              </p>
            </div>
          )}

          {!error && badges.length > 0 && (
            <div className={`${grid} mb-8`}>
              {badges.map((badge) => {
                const earned = isBadgeEarned(badge);
                const status = getBadgeStatus(badge);

                return (
                  <Card key={badge.id} className={achievementCardHover}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Trophy
                          size={26}
                          className={earned ? "text-accent" : "text-muted"}
                          aria-hidden="true"
                        />
                        <h2 className="m-0 text-base font-semibold text-ink">
                          {badge.name}
                        </h2>
                      </div>

                      <span className={achievementStatusText(status)}>
                        {status === "earned"
                          ? "Earned"
                          : status === "needs-session"
                            ? "Needs Session"
                            : "Locked"}
                      </span>
                    </div>

                    <p className="mt-3 mb-2 text-sm text-ink">
                      {badge.description}
                    </p>

                    <p className={`${muted} m-0 text-xs`}>
                      {formatCriteria(badge.criteria)} &ge; {badge.threshold}
                    </p>

                    {status === "earned" && badge.earned_at && (
                      <p className={`${muted} mt-2 mb-0 text-xs`}>
                        Unlocked {new Date(badge.earned_at).toLocaleDateString()}
                      </p>
                    )}

                    {status === "needs-session" && (
                      <p className={`${muted} mt-2 mb-0 text-xs`}>
                        Complete a session to unlock.
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}