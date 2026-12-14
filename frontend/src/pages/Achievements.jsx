import { useCallback, useEffect, useState } from "react";
import { Award, Flame, RefreshCw } from "lucide-react";
import { api } from "../api.js";
import {
  Card,
  Error,
  SkeletonGrid,
  btnSecondary,
  cardBox,
  grid,
  muted,
  tagInactive,
  tagOk,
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Achievements
          </h1>
          <p className={`${muted} mt-1 mb-0 text-sm`}>
            Track your milestones and celebrate your progress.
          </p>
        </div>

        <button
          type="button"
          className={`${btnSecondary} inline-flex items-center gap-1.5`}
          disabled={loading || refreshing}
          onClick={() => fetchAchievements({ isRefresh: true })}
        >
          <RefreshCw
            size={15}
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
              <Card title="Your Progress">
                <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <Award size={16} className="text-accent" aria-hidden="true" />
                    {earnedCount} of {totalCount} achievements earned
                  </span>
                  <strong className="text-xl font-bold text-accent">
                    {progress}%
                  </strong>
                </div>

                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-line"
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

              <Card title="Weekly Streak">
                <div className="mb-3 flex items-center gap-8">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-3xl font-bold leading-tight text-accent">
                      {streak?.current_count ?? 0}
                    </span>
                    <span className={`${muted} text-xs`}>Current Weeks</span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="text-3xl font-bold leading-tight text-accent">
                      {streak?.longest_count ?? 0}
                    </span>
                    <span className={`${muted} text-xs`}>Best Streak</span>
                  </div>

                  <Flame
                    size={24}
                    className="ml-auto text-amber-500"
                    aria-hidden="true"
                  />
                </div>

                <p className={`${muted} m-0 text-xs leading-relaxed`}>
                  Complete at least one session every week to maintain your
                  streak.
                </p>
              </Card>
            </div>
          )}

          <Error error={error} />

          {!error && badges.length === 0 && (
            <div className={`${cardBox} p-8 text-center`}>
              <p className={`${muted} m-0 text-sm`}>
                No achievements are available yet. Start completing sessions to
                build your progress!
              </p>
            </div>
          )}

          {!error && badges.length > 0 && (
            <div className={`${grid} mb-8`}>
              {badges.map((badge) => {
                const status = getBadgeStatus(badge);
                const badgeClass =
                  status === "earned"
                    ? tagOk
                    : status === "needs-session"
                      ? "inline-flex w-fit items-center rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
                      : tagInactive;

                return (
                  <Card key={badge.id} title={badge.name}>
                    <div className="flex flex-col items-start gap-2.5">
                      <span className={badgeClass}>
                        {status === "earned"
                          ? "Earned"
                          : status === "needs-session"
                            ? "Needs Session"
                            : "Locked"}
                      </span>

                      <p className="m-0 text-sm leading-relaxed text-ink">
                        {badge.description}
                      </p>

                      <p className={`${muted} m-0 text-xs`}>
                        Criteria: {formatCriteria(badge.criteria)} &ge;{" "}
                        {badge.threshold}
                      </p>

                      {status === "earned" && badge.earned_at && (
                        <p className="m-0 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Unlocked:{" "}
                          {new Date(badge.earned_at).toLocaleDateString()}
                        </p>
                      )}

                      {status === "needs-session" && (
                        <p className="m-0 w-full rounded-md border-l-3 border-amber-600 bg-amber-500/15 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                          Complete a session to unlock this achievement.
                        </p>
                      )}
                    </div>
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