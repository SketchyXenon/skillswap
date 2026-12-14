import { useState } from "react";
import { CalendarX, Clock, MapPin } from "lucide-react";
import {
  Error as ErrorAlert,
  SkeletonGrid,
  cardBox,
  muted,
} from "../../components/ui.jsx";
import {
  Avatar,
  CountTabs,
  EmptyState,
  PageHeader,
  StatusTag,
  fmtDateTime,
  fullName,
  useLoad,
} from "./parts.jsx";

const TABS = [
  ["SCHEDULED", "Scheduled"],
  ["DONE", "Done"],
  ["CANCELLED", "Cancelled"],
  ["", "All"],
];

const EMPTY_COPY = {
  SCHEDULED: "No sessions are scheduled. They appear once students book a time for an accepted swap.",
  DONE: "No sessions have been completed yet.",
  CANCELLED: "No sessions have been cancelled.",
  "": "No sessions exist yet.",
};

function DateBlock({ iso }) {
  const date = new Date(iso);
  return (
    <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-accent-soft text-accent">
      <span className="text-xs font-semibold">
        {date.toLocaleDateString(undefined, { month: "short" })}
      </span>
      <span className="text-xl font-extrabold leading-none">{date.getDate()}</span>
    </div>
  );
}

function SessionCard({ session }) {
  return (
    <li className={`${cardBox} flex flex-wrap items-center gap-4`}>
      <DateBlock iso={session.scheduled_at} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 font-semibold">{session.skill}</p>
          <StatusTag status={session.status} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <Avatar user={session.teacher} className="size-6 text-xs" />
          <span>{fullName(session.teacher)}</span>
          <span className={muted}>teaches</span>
          <Avatar user={session.learner} className="size-6 text-xs" />
          <span>{fullName(session.learner)}</span>
        </div>
      </div>

      <div className={`${muted} flex flex-col gap-1 text-sm`}>
        <span className="inline-flex items-center gap-1.5">
          <Clock size={14} aria-hidden="true" />
          {fmtDateTime(session.scheduled_at)}, {session.duration_mins} min
        </span>
        {session.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} aria-hidden="true" />
            {session.location}
          </span>
        )}
      </div>
    </li>
  );
}

export default function InstructorSessions() {
  const { data, loading, error } = useLoad("/instructor/sessions/");
  const [tab, setTab] = useState("SCHEDULED");

  const sessions = data ?? [];
  const counts = {
    SCHEDULED: sessions.filter((s) => s.status === "SCHEDULED").length,
    DONE: sessions.filter((s) => s.status === "DONE").length,
    CANCELLED: sessions.filter((s) => s.status === "CANCELLED").length,
    "": sessions.length,
  };
  // Scheduled sessions read best soonest-first; history reads newest-first.
  const visible = (tab ? sessions.filter((s) => s.status === tab) : sessions).slice();
  if (tab === "SCHEDULED") {
    visible.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  }

  return (
    <section>
      <PageHeader
        title="Sessions"
        subtitle="Follow every peer session on SkillSwap. Students manage their own sessions; you can watch how they are going."
      />

      <CountTabs tabs={TABS} value={tab} onChange={setTab} counts={counts} />
      <ErrorAlert error={error} />

      {loading ? (
        <SkeletonGrid count={3} />
      ) : visible.length === 0 ? (
        <EmptyState Icon={CalendarX} title="No sessions here">
          {EMPTY_COPY[tab]}
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {visible.map((session) => (
            <SessionCard key={session.id} session={session} />
          ))}
        </ul>
      )}
    </section>
  );
}
