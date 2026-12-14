import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Inbox,
  Users,
} from "lucide-react";
import { useAuth } from "../../App.jsx";
import { Error as ErrorAlert, cardBox, muted } from "../../components/ui.jsx";
import {
  Avatar,
  fmtDate,
  fmtDateTime,
  fullName,
  useLoad,
} from "./parts.jsx";

const STATS = [
  { key: "pending_requests", label: "Requests to review", Icon: Inbox, to: "/instructor/requests" },
  { key: "upcoming_sessions", label: "Sessions coming up", Icon: CalendarClock, to: "/instructor/sessions" },
  { key: "students", label: "Students on SkillSwap", Icon: Users, to: "/instructor/skills" },
  { key: "active_offers", label: "Skills on offer", Icon: BookOpen, to: "/instructor/skills" },
];

const heroLink =
  "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold no-underline";

function NextSession({ session }) {
  if (!session) {
    return (
      <div className="rounded-xl border border-white/15 bg-white/10 p-4 text-sm text-white/80">
        <p className="m-0 font-semibold text-white">No sessions scheduled</p>
        <p className="mb-0 mt-1">Accepted swaps will show up here once students book a time.</p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-white/15 bg-white/10 p-4 text-sm">
      <p className="m-0 text-white/70">Next session</p>
      <p className="mb-0 mt-1 text-base font-semibold text-white">{session.skill}</p>
      <p className="mb-0 mt-1 text-white/80">{fmtDateTime(session.scheduled_at)}</p>
      <p className="mb-0 mt-2 text-white/80">
        {fullName(session.teacher)} teaching {fullName(session.learner)}
      </p>
    </div>
  );
}

export default function InstructorWorkspace() {
  const { user } = useAuth();
  const overview = useLoad("/instructor/overview/");
  const pending = useLoad("/instructor/requests/?status=PENDING");

  const stats = overview.data;
  const waiting = (pending.data ?? []).slice(0, 4);
  const count = stats?.pending_requests ?? 0;
  const name = user?.first_name || user?.username || "instructor";

  const headline = overview.loading
    ? "Checking your queue"
    : count > 0
      ? `${count} swap ${count === 1 ? "request is" : "requests are"} waiting for you`
      : "Your review queue is clear";

  return (
    <div>
      <section className="relative overflow-hidden rounded-2xl bg-brand-deep p-[clamp(1.25rem,4vw,2.25rem)] text-white shadow-card-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-accent/25 blur-3xl"
        />
        <div className="relative grid items-end gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="m-0 text-sm text-white/70">Welcome back, {name}</p>
            <h1 className="mb-3 mt-2 max-w-xl text-[clamp(1.6rem,4.5vw,2.4rem)] leading-tight text-white">
              {headline}
            </h1>
            <p className="mb-5 mt-0 max-w-lg text-white/80">
              Approve swaps between students, keep an eye on their sessions, and add skills they can trade.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/instructor/requests"
                className={`${heroLink} bg-white text-[#061826] hover:bg-white/90`}
              >
                Review requests
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/instructor/skills"
                className={`${heroLink} border border-white/30 bg-white/10 text-white hover:bg-white/20`}
              >
                Add a skill
              </Link>
            </div>
          </div>
          <NextSession session={stats?.next_session} />
        </div>
      </section>

      <ErrorAlert error={overview.error} className="mt-6" />

      <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line shadow-card lg:grid-cols-4">
        {STATS.map(({ key, label, Icon, to }) => (
          <Link
            key={key}
            to={to}
            className="flex flex-col gap-3 bg-card p-4 text-ink no-underline transition-colors hover:bg-accent-soft"
          >
            <Icon size={20} className="text-accent" aria-hidden="true" />
            <span className="text-3xl font-extrabold leading-none">
              {overview.loading ? "–" : (stats?.[key] ?? 0)}
            </span>
            <span className={`${muted} text-sm`}>{label}</span>
          </Link>
        ))}
      </div>

      <section className="relative mt-8 overflow-hidden rounded-2xl bg-brand-deep p-[clamp(1.25rem,4vw,2rem)] text-white shadow-card-lg">
        <h2 className="mb-4 mt-0 text-white">Waiting for review</h2>
        <ErrorAlert error={pending.error} />
        {!pending.loading && waiting.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-white/25 bg-white/5 px-6 py-10 text-center">
            <span className="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-white/10">
              <Inbox size={22} aria-hidden="true" />
            </span>
            <p className="m-0 text-lg font-semibold text-white">Nothing to review</p>
            <p className="mb-0 mt-1 max-w-md text-sm text-white/75">
              When students send each other swap requests, they will appear here for you to accept or decline.
            </p>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {waiting.map((request) => (
              <li key={request.id}>
                <Link
                  to="/instructor/requests"
                  className={`${cardBox} flex flex-wrap items-center gap-4 text-ink no-underline`}
                >
                  <div className="flex items-center gap-2">
                    <Avatar user={request.requester} />
                    <ArrowRight size={16} className="text-muted" aria-hidden="true" />
                    <Avatar user={request.receiver} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate font-semibold">
                      {fullName(request.requester)} and {fullName(request.receiver)}
                    </p>
                    <p className={`${muted} m-0 truncate text-sm`}>
                      {request.requester_skill} for {request.receiver_skill}
                    </p>
                  </div>
                  <span className={`${muted} text-sm`}>{fmtDate(request.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}