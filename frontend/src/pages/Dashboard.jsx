import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CircleArrowDown,
  CircleArrowUp,
  Sparkles,
  Trophy,
} from "lucide-react";
import { api } from "../api.js";
import { Error, muted } from "../components/ui.jsx";
import "../styles.css";

const navy = "bg-brand-deep";
const panel = "flex flex-col gap-3 rounded-3xl border border-line bg-card p-6";
const cardTitle = `m-0 text-[15px] font-bold ${muted}`;
const bigNumber =
  "m-0 text-[clamp(2rem,5vw,2.75rem)] font-extrabold leading-tight tracking-tight text-ink";
const pillButton =
  "inline-flex items-center gap-2 self-start rounded-full bg-accent px-6 py-3 text-[15px] font-bold text-accent-ink no-underline hover:bg-accent-dark";

const actions = [
  { to: "/offers", title: "Post a skill you can teach", text: "Share what you’re great at.", Icon: CircleArrowUp },
  { to: "/needs", title: "Post a skill you want to learn", text: "Tell others what you’re after.", Icon: CircleArrowDown },
  { to: "/matches", title: "See AI matches", text: "Suggested swap partners for you.", Icon: Sparkles, featured: true },
  { to: "/sessions", title: "Check your sessions", text: "Keep your weekly streak alive.", Icon: Calendar },
];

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

export default function Dashboard({ user }) {
  const [streak, setStreak] = useState(null);
  const [badges, setBadges] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api("/streak/"),
      api("/achievements/"),
      api("/swap-requests/?status=PENDING"),
    ])
      .then(([streakData, achievementData, requestData]) => {
        setStreak(streakData);
        setBadges(achievementData.filter((a) => a.earned_at));
        setRequests(requestData);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  // Last 8 weeks: the most recent N circles are filled, N = current streak (max 8)
  const currentCount = streak?.current_count ?? 0;
  const tier = getStreakTier(currentCount);
  const filled = Math.min(currentCount, 8);
  const weeks = Array.from({ length: 8 }, (_, i) => i >= 8 - filled);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 text-4xl font-extrabold tracking-tight">
          Welcome back, {user?.username || "there"}
        </h1>
      </header>

      <Error error={error} />

      <div className="mt-7 grid gap-5 lg:grid-cols-[2fr_1fr]">
        {/* Streak hero */}
        <section className={`${navy} flex flex-col gap-5 rounded-[28px] p-8 text-white`}>
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#60c1e5]">
            <FlameIcon level={loading ? "cold" : tier.level} size={26} />
            <span>Your streak</span>
            {!loading && (
              <span className="text-slate-300 font-medium">· {tier.label}</span>
            )}
          </div>
          <p className="m-0 flex flex-wrap items-baseline gap-3">
            <span className="text-[clamp(3rem,8vw,5.5rem)] font-extrabold leading-none tracking-tighter">
              {loading ? "…" : streak?.current_count ?? "-"}
            </span>
            <span className="text-3xl font-bold text-slate-300">weeks</span>
          </p>
          <p className="m-0 max-w-md text-base leading-relaxed text-slate-300">
            Longest: {loading ? "…" : streak?.longest_count ?? "-"} weeks. Complete a session
            each week to keep it alive.
          </p>
          <div
            className="flex flex-wrap items-center gap-2.5"
            role="img"
            aria-label={`Last 8 weeks: ${filled} completed`}
          >
            {weeks.map((done, i) => (
              <span
                key={i}
                className={`h-[30px] w-[30px] rounded-full border-2 ${
                  done ? "border-[#60c1e5] bg-[#60c1e5]" : "border-dashed border-slate-500"
                }`}
              />
            ))}
            <span className="ml-1.5 text-[13px] text-slate-300">Last 8 weeks</span>
          </div>
          <Link to="/sessions" className={pillButton}>
            Check your sessions
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>

        <div className="grid gap-5">
          {/* Achievements */}
          <article className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={cardTitle}>Achievements</h2>
              <Trophy size={20} className="text-accent" aria-hidden="true" />
            </div>
            <p className={bigNumber}>
              {loading ? "…" : badges.length}
              <span className={muted}> earned</span>
            </p>
            <div className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  title={badges[i]?.name}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    badges[i]
                      ? "bg-accent-soft text-accent dark:bg-accent/15"
                      : "border-2 border-dashed border-line"
                  }`}
                >
                  {badges[i] && <Trophy size={18} aria-hidden="true" />}
                </span>
              ))}
            </div>
            <p className={`m-0 text-[15px] ${muted}`}>
              {loading ? "Loading achievements…" : badges.map((b) => b.name).join(", ") || "None yet."}
            </p>
            <Link to="/achievements" className={pillButton}>
              See all badges <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </article>

          {/* Pending requests */}
          <article className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={cardTitle}>Pending swap requests</h2>
              <ArrowLeftRight size={20} className="text-accent" aria-hidden="true" />
            </div>
            <p className={bigNumber}>{loading ? "…" : requests.length}</p>
            <p className={`m-0 text-[15px] ${muted}`}>Requests waiting for an answer.</p>
            <Link to="/requests" className={pillButton}>
              Open requests <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </article>
        </div>
      </div>

      {/* Quick actions */}
      <section className="mb-8 mt-8 flex flex-col gap-4">
        <h2 className="m-0 text-xl font-extrabold text-ink">Quick actions</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map(({ to, title, text, Icon, featured }) => (
            <Link
              key={to}
              to={to}
              className={`group flex min-h-[200px] flex-col justify-between gap-10 rounded-3xl border p-6 no-underline transition hover:-translate-y-1 hover:shadow-card-lg ${
                featured
                  ? `${navy} border-transparent text-white`
                  : "border-line bg-card text-ink hover:border-accent"
              }`}
            >
              <div className="flex items-start justify-between">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                    featured ? "bg-white/15 text-[#60c1e5]" : "bg-accent-soft text-accent dark:bg-accent/15"
                  }`}
                >
                  <Icon size={22} aria-hidden="true" />
                </span>
                {featured && (
                  <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-ink">
                    AI
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="m-0 text-[17px] font-extrabold leading-snug">{title}</h3>
                  <p className={`mb-0 mt-1.5 text-sm leading-normal ${featured ? "text-slate-300" : muted}`}>
                    {text}
                  </p>
                </div>
                <span
                  className={`flex h-10 w-[72px] shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    featured
                      ? "border-white bg-accent text-accent-ink"
                      : "border-ink bg-accent-soft text-accent dark:bg-accent/15 group-hover:bg-accent group-hover:text-accent-ink dark:group-hover:bg-accent"
                  }`}
                >
                  <ArrowUpRight size={18} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}