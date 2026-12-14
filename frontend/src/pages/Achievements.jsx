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

const achievementStatusText = (status) => {
  if (status === "earned") {
    return "rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent whitespace-nowrap";
  }
  if (status === "needs-session") {
    return "rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent whitespace-nowrap";
  }
  return `rounded-full border border-line bg-card px-2.5 py-0.5 text-xs ${muted} whitespace-nowrap`;
};

function normalizeBadges(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.achievements)) return data.achievements;
  return [];
}

function isBadgeEarned(badge) {
  return Boolean(badge?.earned_at || badge?.earned || badge?.unlocked);
}

function getBadgeCategory(badge) {
  const criteria = String(badge?.criteria ?? "").toUpperCase();
  if (
    SESSION_CRITERIA.has(criteria) ||
    criteria.includes("SESSION") ||
    criteria.includes("SWAP")
  ) {
    return "session";
  }
  if (criteria.includes("STREAK") || criteria.includes("WEEK")) {
    return "streak";
  }
  if (criteria.includes("REVIEW") || criteria.includes("STAR")) {
    return "review";
  }
  return "other";
}

function getBadgeCurrentCount(badge, category, streak) {
  const rawValue =
    badge?.progress ??
    badge?.current_count ??
    badge?.current ??
    badge?.completed_sessions ??
    badge?.sessions_completed ??
    badge?.review_count ??
    badge?.five_star_reviews ??
    badge?.count;

  const parsed = Number(rawValue);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed;
  }

  // Fallback to live streak count for streak-based badges if badge payload lacks progress
  if (category === "streak" && streak?.current_count != null) {
    const streakVal = Number(streak.current_count);
    if (Number.isFinite(streakVal) && streakVal >= 0) return streakVal;
  }

  return 0;
}

function getBadgeHint(category, target, currentCount) {
  const remaining = Math.max(target - currentCount, 0);
  if (remaining === 0) return "Ready to unlock";

  if (category === "session") {
    if (target === 1) return "Finish 1 session to unlock";
    return `${remaining} ${remaining === 1 ? "session" : "sessions"} left to unlock`;
  }

  if (category === "streak") {
    return `${remaining} ${remaining === 1 ? "week" : "weeks"} left in your streak`;
  }

  if (category === "review") {
    return `${remaining} more 5-star ${remaining === 1 ? "review" : "reviews"} to unlock`;
  }

  return `${remaining} left to unlock`;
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

  const getBadgeStatus = (badge, category) => {
    if (isBadgeEarned(badge)) return "earned";
    return category === "session" ? "needs-session" : "locked";
  };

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
                const category = getBadgeCategory(badge);
                const status = getBadgeStatus(badge, category);
                const isSessionCard = status === "needs-session";
                const target = Math.max(1, Number(badge?.threshold) || 1);
                const currentCount = earned
                  ? target
                  : getBadgeCurrentCount(badge, category, streak);
                const percent = earned
                  ? 100
                  : Math.min(
                      100,
                      Math.max(0, Math.round((currentCount / target) * 100)),
                    );

                return (
                  <Card
                    key={badge.id}
                    className={`flex flex-col justify-between ${achievementCardHover} ${
                      isSessionCard ? "border-accent/30" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Trophy
                            size={26}
                            className={
                              earned
                                ? "text-accent"
                                : isSessionCard
                                  ? "text-accent/80"
                                  : "text-muted"
                            }
                            aria-hidden="true"
                          />
                          <h2 className="m-0 text-base font-semibold text-ink">
                            {badge.name}
                          </h2>
                        </div>

                        <span className={achievementStatusText(status)}>
                          {status === "earned"
                            ? "Earned"
                            : isSessionCard
                              ? "Needs Session"
                              : "Locked"}
                        </span>
                      </div>

                      <p className="mt-3 mb-0 text-sm text-ink">
                        {badge.description}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={muted}>
                          {status === "earned" && badge.earned_at
                            ? `Unlocked ${new Date(badge.earned_at).toLocaleDateString()}`
                            : getBadgeHint(category, target, currentCount)}
                        </span>
                        <span className="font-semibold text-ink">
                          {currentCount} / {target}
                        </span>
                      </div>

                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-line"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${badge.name} progress`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            earned || isSessionCard ? "bg-accent" : "bg-muted/60"
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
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