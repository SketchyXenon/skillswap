import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarCheck,
  Check,
  Sparkles,
  Trophy,
} from "lucide-react";
import { api } from "../api.js";
import { Error, muted } from "../components/ui.jsx";
import "../styles.css";
{
  /*contributed by :john-carl-leoniso, tongco-charis, gie-ann-lapesigue, v-john-harabay*/
}
const btn =
  "inline-flex min-h-11 items-center gap-2 self-start rounded-[10px] bg-[#2563eb] px-5 py-2.5 text-[15px] font-bold text-white no-underline shadow-[0_3px_0_#1d4ed8] transition hover:bg-[#1d4ed8]";
const panel = "rounded-2xl border border-line bg-card shadow-card";
const bigNumber =
  "m-0 text-[clamp(2.25rem,5vw,3rem)] font-extrabold leading-none tracking-tight text-ink";

const STEPS = [
  {
    key: "offer",
    label: "Post an offer",
    title: "Post a skill you can teach",
    text: "Start with just one. Students looking for it will be able to find you.",
    to: "/offers",
    cta: "Post an offer",
  },
  {
    key: "need",
    label: "Post a need",
    title: "Post a skill you want to learn",
    text: "Tell others what you’re after so we can find you a match.",
    to: "/needs",
    cta: "Post a need",
  },
  {
    key: "session",
    label: "Book a session",
    title: "Book your first session",
    text: "A completed session starts your weekly streak.",
    to: "/sessions",
    cta: "Open sessions",
  },
];

const RING = 2 * Math.PI * 44;

function getStreakTier(weeks = 0) {
  if (weeks >= 15) return { level: "relentless", label: "Relentless" };
  if (weeks >= 7) return { level: "unstoppable", label: "Unstoppable" };
  if (weeks >= 4) return { level: "heating", label: "Heating Up" };
  if (weeks >= 1) return { level: "warming", label: "Warming Up" };
  return { level: "cold", label: "Inactive" };
}

function FlameIcon({ level, size = 26 }) {
  return (
    <svg
      className={`sp-flame is-${level}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="M13.5 2.2c.4 2.5-.8 4.4-2.3 5.9-1.3 1.3-2.2 2.4-2.2 4.1 0 1.4 1 2.6 2.4 2.8-.6-.8-.8-1.9-.3-2.9.5-1 1.5-1.6 2.1-2.5.9 1.1 1.8 2.3 1.8 3.9 0 2.5-2 4.5-4.5 4.5S6 16 6 13.5c0-3.2 2.1-5.6 4.2-7.7 1.3-1.3 2.5-2.4 3.3-3.6z"
      />
    </svg>
  );
}
// -------------------------------------------------------------------------------

const asList = (data) =>
  Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : null;
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const shortDay = (d) =>
  d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

function sessionDate(session) {
  const d = session.scheduled_at ? new Date(session.scheduled_at) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

export default function Dashboard({ user }) {
  const [streak, setStreak] = useState(null);
  const [badges, setBadges] = useState([]);
  const [requests, setRequests] = useState([]);
  const [offers, setOffers] = useState(null);
  const [needs, setNeeds] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const optional = (path) =>
      api(path)
        .then(asList)
        .catch(() => null);

    Promise.all([
      api("/streak/"),
      api("/achievements/"),
      api("/swap-requests/?status=PENDING"),
      optional("/offers/?mine=1"),
      optional("/needs/?mine=1"),
      optional("/sessions/"),
    ])
      .then(
        ([
          streakData,
          achievementData,
          requestData,
          offerData,
          needData,
          sessionData,
        ]) => {
          setStreak(streakData);
          setBadges(achievementData.filter((a) => a.earned_at));
          setRequests(requestData);
          setOffers(offerData);
          setNeeds(needData);
          setSessions(sessionData);
        },
      )
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  const currentCount = streak?.current_count ?? 0;
  const tier = getStreakTier(currentCount);
  const filled = Math.min(currentCount, 8);
  const weeks = Array.from({ length: 8 }, (_, i) => i >= 8 - filled);

  const completed = sessions
    ? sessions.filter((s) => s.status === "DONE").length
    : null;

  const done = {
    offer: (offers?.length ?? 0) > 0,
    need: (needs?.length ?? 0) > 0,
    session: (completed ?? 0) > 0 || (streak?.longest_count ?? 0) > 0,
  };
  const doneCount = STEPS.filter((s) => done[s.key]).length;
  const next = STEPS.find((s) => !done[s.key]);

  const weekDays = useMemo(() => {
    const now = new Date();
    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ((now.getDay() + 6) % 7),
    );
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
  }, []);
  const today = new Date();
  const perDay = weekDays.map(
    (d) =>
      (sessions ?? []).filter((s) => {
        if (s.status === "CANCELLED") return false;
        const when = sessionDate(s);
        return when && sameDay(when, d);
      }).length,
  );
  const weekTotal = perDay.reduce((a, b) => a + b, 0);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 text-4xl font-extrabold tracking-tight">
          Welcome back,{" "}
          <span className="text-accent">{user?.username || "there"}</span>
        </h1>
      </header>

      <Error error={error} />

      <div className="mt-7 grid gap-5 lg:grid-cols-[7fr_5fr]">
        <section
          className="relative flex flex-col gap-5 overflow-hidden rounded-3xl border border-transparent bg-[#2563eb] p-8 text-white shadow-card-lg dark:border-line dark:bg-card dark:shadow-card"
          aria-label="Your next step"
        >
          <svg
            className="pointer-events-none absolute -bottom-24 -right-16 text-white opacity-15"
            width="340"
            height="340"
            viewBox="0 0 340 340"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="170" cy="170" r="60" />
            <circle cx="170" cy="170" r="110" />
            <circle cx="170" cy="170" r="160" />
          </svg>

          <div className="relative flex items-center justify-between gap-6">
            <div className="flex flex-col items-start gap-3">
              <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-bold">
                Your next step
              </span>
              <h2 className="m-0 text-[clamp(1.6rem,3.2vw,2.1rem)] font-extrabold leading-tight">
                {loading ? "…" : next ? next.title : "You’re all set"}
              </h2>
              <p className="m-0 max-w-sm text-base leading-relaxed opacity-90">
                {loading
                  ? "Loading your progress…"
                  : next
                    ? next.text
                    : "Your next swap is one click away. See who matches your skills."}
              </p>
              {!loading && (
                <Link
                  to={next ? next.to : "/matches"}
                  className="mt-1.5 inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-white px-5 py-2.5 text-[15px] font-bold text-[#1d4ed8] no-underline shadow-[0_3px_0_rgba(6,24,38,0.35)] transition hover:-translate-y-px dark:bg-[#2563eb] dark:text-white dark:shadow-[0_3px_0_#1d4ed8]"
                >
                  {next ? next.cta : "See AI matches"}
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}
            </div>

            <div
              className="relative h-[104px] w-[104px] shrink-0"
              role="img"
              aria-label={`${doneCount} of 3 steps done`}
            >
              <svg
                width="104"
                height="104"
                viewBox="0 0 104 104"
                aria-hidden="true"
              >
                <circle
                  cx="52"
                  cy="52"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity=".25"
                  strokeWidth="10"
                />
                <circle
                  cx="52"
                  cy="52"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={RING}
                  strokeDashoffset={RING * (1 - doneCount / 3)}
                  transform="rotate(-90 52 52)"
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[1.75rem] font-extrabold leading-none">
                  {doneCount}/3
                </span>
                <span className="text-xs font-semibold opacity-90">done</span>
              </div>
            </div>
          </div>

          <ol className="relative m-0 flex list-none flex-wrap gap-4 rounded-2xl bg-white/15 p-[1.1rem_1.25rem] dark:bg-white/5">
            {STEPS.map((step, i) => {
              const isDone = done[step.key];
              const isNext = next?.key === step.key;
              return (
                <li
                  key={step.key}
                  className="flex min-w-[9rem] flex-1 items-center gap-3"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-[17px] font-extrabold ${
                      isDone || isNext
                        ? "border-white bg-white text-[#2563eb] dark:border-[#2563eb] dark:bg-[#2563eb] dark:text-white"
                        : "border-dashed border-white/70"
                    }`}
                  >
                    {isDone ? (
                      <Check size={18} strokeWidth={3} aria-hidden="true" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="flex flex-col items-start gap-1">
                    <span className="text-[15px] font-bold">{step.label}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isNext
                          ? "bg-white text-[#1d4ed8] dark:bg-[#2563eb] dark:text-white"
                          : "opacity-90"
                      }`}
                    >
                      {isDone ? "Done" : isNext ? "Next" : "Later"}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        <section
          className={`${panel} flex flex-col gap-4 p-7`}
          aria-label="Your streak"
        >
          <div className="flex items-center gap-2 text-[15px] font-bold text-accent">
            <FlameIcon level={loading ? "cold" : tier.level} size={26} />
            <span>Your streak</span>
            {!loading && (
              <span className={`font-medium ${muted}`}>· {tier.label}</span>
            )}
          </div>
          <p className="m-0 flex flex-wrap items-baseline gap-3">
            <span className="text-[clamp(3rem,7vw,4.5rem)] font-extrabold leading-none tracking-tighter text-ink">
              {loading ? "…" : (streak?.current_count ?? "-")}
            </span>
            <span className={`text-3xl font-bold ${muted}`}>
              {currentCount === 1 ? "week" : "weeks"}
            </span>
          </p>
          <p className={`m-0 max-w-md text-base leading-relaxed ${muted}`}>
            Longest: {loading ? "…" : (streak?.longest_count ?? "-")}{" "}
            {streak?.longest_count === 1 ? "week" : "weeks"}. Complete a session
            each week to keep it alive.
          </p>
          <div
            className="flex flex-wrap items-center gap-2"
            role="img"
            aria-label={`Last 8 weeks: ${filled} completed`}
          >
            {weeks.map((didIt, i) => (
              <span
                key={i}
                className={`h-[26px] w-[26px] rounded-full border-2 ${
                  didIt
                    ? "border-accent bg-accent"
                    : "border-dashed border-muted"
                }`}
              />
            ))}
            <span className={`ml-1.5 text-[13px] ${muted}`}>Last 8 weeks</span>
          </div>
          <Link to="/sessions" className={`${btn} mt-auto`}>
            Check your sessions
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </div>

      <div className="mt-5 flex flex-col gap-5">
        <section
          className={`${panel} grid divide-y divide-line py-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0`}
          aria-label="At a glance"
        >
          <div className="flex flex-col gap-2 px-7 py-3 sm:py-1">
            <h2
              className={`m-0 flex items-center gap-2 text-[15px] font-semibold ${muted}`}
            >
              <Trophy size={20} className="text-accent" aria-hidden="true" />{" "}
              Badges earned
            </h2>
            <div className="flex items-center gap-4">
              <p className={bigNumber}>{loading ? "…" : badges.length}</p>
              <div className="flex gap-2" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    title={badges[i]?.name}
                    className={`flex h-[34px] w-[34px] items-center justify-center rounded-full ${
                      badges[i]
                        ? "border-2 border-accent bg-accent-soft text-accent-dark dark:bg-accent/15 dark:text-accent"
                        : "border-[1.5px] border-dashed border-muted"
                    }`}
                  >
                    {badges[i] && <Trophy size={16} />}
                  </span>
                ))}
              </div>
            </div>
            {!loading && badges.length > 0 && (
              <p className={`m-0 text-sm ${muted}`}>
                {badges.map((b) => b.name).join(", ")}
              </p>
            )}
            <Link to="/achievements" className={`${btn} mt-2.5`}>
              See all badges <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-2 px-7 py-3 sm:py-1">
            <h2
              className={`m-0 flex items-center gap-2 text-[15px] font-semibold ${muted}`}
            >
              <ArrowLeftRight
                size={20}
                className="text-accent"
                aria-hidden="true"
              />{" "}
              Pending requests
            </h2>
            <p className={bigNumber}>{loading ? "…" : requests.length}</p>
            <Link to="/requests" className={`${btn} mt-2.5`}>
              Open requests <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-2 px-7 py-3 sm:py-1">
            <h2
              className={`m-0 flex items-center gap-2 text-[15px] font-semibold ${muted}`}
            >
              <CalendarCheck
                size={20}
                className="text-accent"
                aria-hidden="true"
              />{" "}
              Sessions done
            </h2>
            <p className={bigNumber}>{loading ? "…" : (completed ?? "–")}</p>
            <Link to="/sessions" className={`${btn} mt-2.5`}>
              Open sessions <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
        <section className={`${panel} p-7`} aria-label="This week">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-xl font-bold">
              This week{" "}
              <span className={`text-[15px] font-semibold ${muted}`}>
                · {shortDay(weekDays[0])} – {shortDay(weekDays[6])}
              </span>
            </h2>
            <Link to="/sessions" className={btn}>
              Open sessions <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <div className="relative mt-6">
            <div
              className="absolute left-[6%] right-[6%] top-12 border-t-2 border-dashed border-line"
              aria-hidden="true"
            />
            <ol className="relative m-0 flex list-none gap-1 p-0">
              {weekDays.map((d, i) => {
                const isToday = sameDay(d, today);
                const count = perDay[i];
                return (
                  <li
                    key={d.toISOString()}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <span className={`text-[13px] font-semibold ${muted}`}>
                      {d.toLocaleDateString(undefined, { weekday: "short" })}
                    </span>
                    <span
                      className={`flex h-[50px] w-[50px] items-center justify-center rounded-full text-lg font-bold ${
                        isToday
                          ? "border-2 border-[#2563eb] bg-[#2563eb] text-white ring-[6px] ring-accent-soft dark:ring-[#2563eb]/30"
                          : count > 0
                            ? "border-2 border-accent bg-accent-soft text-accent-dark dark:bg-accent/15 dark:text-accent"
                            : "border-2 border-dashed border-muted bg-card text-ink"
                      }`}
                    >
                      {count > 0 && !isToday ? (
                        <Check size={20} strokeWidth={3} aria-hidden="true" />
                      ) : (
                        d.getDate()
                      )}
                    </span>
                    <span
                      className={`min-h-4 text-xs font-bold ${isToday ? "text-accent" : count > 0 ? "text-accent-dark dark:text-accent" : ""}`}
                    >
                      {isToday
                        ? `Today${count > 0 ? ` · ${count} session${count > 1 ? "s" : ""}` : ""}`
                        : count > 0
                          ? `${count} session${count > 1 ? "s" : ""}`
                          : "\u00a0"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <p className={`mb-0 mt-5 text-[15px] ${muted}`}>
            {weekTotal > 0 ? (
              <strong className="text-ink">
                {weekTotal} session{weekTotal > 1 ? "s" : ""} this week. Keep it
                up.
              </strong>
            ) : (
              <>
                No sessions yet.{" "}
                <strong className="text-ink">
                  Book one to start your streak.
                </strong>
              </>
            )}
          </p>
        </section>
        <Link
          to="/matches"
          className={`${panel} group mb-8 flex items-center gap-4 px-6 py-[1.1rem] text-ink no-underline transition hover:border-accent`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-dark dark:bg-accent/15 dark:text-accent">
            <Sparkles size={22} aria-hidden="true" />
          </span>
          <span className="flex-1">
            <span className="flex items-center gap-2 text-[17px] font-bold">
              See AI matches
              <span className="rounded-full bg-[#2563eb] px-2.5 py-0.5 text-xs font-extrabold text-white">
                AI
              </span>
            </span>
            <span className={`text-[15px] ${muted}`}>
              Suggested swap partners for you.
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 font-bold text-accent group-hover:underline">
            View matches <ArrowRight size={16} aria-hidden="true" />
          </span>
        </Link>
      </div>
    </>
  );
}
