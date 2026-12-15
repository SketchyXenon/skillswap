import { useState } from "react";
import { ArrowRight, Check, Inbox, X } from "lucide-react";
import { api } from "../../api.js";
import {
  ConfirmActionDialog,
  Error as ErrorAlert,
  SkeletonGrid,
  Toast,
  btnPrimary,
  cardBox,
  muted,
} from "../../components/ui.jsx";
import {
  Avatar,
  CountTabs,
  EmptyState,
  PageHeader,
  StatusTag,
  fmtDate,
  fullName,
  useLoad,
} from "./parts.jsx";

const TABS = [
  ["PENDING", "Pending"],
  ["ACCEPTED", "Accepted"],
  ["DECLINED", "Declined"],
  ["", "All"],
];

const EMPTY_COPY = {
  PENDING: "No requests are waiting. New swap requests from students will appear here.",
  ACCEPTED: "You have not accepted any requests yet.",
  DECLINED: "You have not declined any requests.",
  "": "No swap requests have been made yet.",
};

function SkillTile({ person, skill }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-accent-soft/60 px-3 py-2">
      <Avatar user={person} className="size-8" />
      <div className="min-w-0">
        <p className={`${muted} m-0 truncate text-xs`}>{fullName(person)} teaches</p>
        <p className="m-0 truncate font-semibold">{skill}</p>
      </div>
    </div>
  );
}

function RequestCard({ request, busy, onAccept, onDecline }) {
  const { requester, receiver } = request;
  return (
    <li className={`${cardBox} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Avatar user={requester} />
            <ArrowRight size={14} className="text-muted" aria-hidden="true" />
            <Avatar user={receiver} />
          </div>
          <div className="min-w-0">
            <p className="m-0 truncate font-semibold">
              {fullName(requester)} asked {fullName(receiver)}
            </p>
            <p className={`${muted} m-0 flex flex-wrap gap-x-3 text-xs`}>
              {requester.program_code && <span>{requester.program_code}</span>}
              {receiver.program_code && <span>{receiver.program_code}</span>}
              <span>Sent {fmtDate(request.created_at)}</span>
            </p>
          </div>
        </div>
        <StatusTag status={request.status} />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <SkillTile person={requester} skill={request.requester_skill} />
        <SkillTile person={receiver} skill={request.receiver_skill} />
      </div>

      {request.message && (
        <p className="m-0 border-l-2 border-accent pl-3 text-sm italic text-muted">
          “{request.message}”
        </p>
      )}

      {request.status === "PENDING" && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`${btnPrimary} inline-flex items-center gap-1.5`}
            disabled={busy}
            onClick={() => onAccept(request)}
          >
            <Check size={16} aria-hidden="true" />
            Accept swap
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-[0.9rem] py-[0.45rem] font-medium text-ink transition-colors hover:border-danger/50 hover:bg-error hover:text-error-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            disabled={busy}
            onClick={() => onDecline(request)}
          >
            <X size={16} aria-hidden="true" />
            Decline
          </button>
        </div>
      )}
    </li>
  );
}

export default function InstructorRequests() {
  const { data, loading, error, setData } = useLoad("/instructor/requests/");
  const [tab, setTab] = useState("PENDING");
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState("");
  const [declining, setDeclining] = useState(null);
  const [declineError, setDeclineError] = useState("");

  const requests = data ?? [];
  const counts = {
    PENDING: requests.filter((r) => r.status === "PENDING").length,
    ACCEPTED: requests.filter((r) => r.status === "ACCEPTED").length,
    DECLINED: requests.filter((r) => r.status === "DECLINED").length,
    "": requests.length,
  };
  const visible = tab ? requests.filter((r) => r.status === tab) : requests;

  async function decide(request, decision) {
    if (!request) return;
    setBusyId(request.id);
    if (decision === "DECLINED") setDeclineError("");
    else setActionError(null);
    try {
      const updated = await api(`/instructor/requests/${request.id}/decision/`, {
        method: "POST",
        body: { decision },
      });
      setData((list) => (list ?? []).map((r) => (r.id === updated.id ? updated : r)));
      setNotice(decision === "ACCEPTED" ? "Swap accepted. The sessions are ready to review." : "Swap request declined.");
      if (decision === "DECLINED") setDeclining(null);
    } catch (requestError) {
      if (decision === "DECLINED") setDeclineError(requestError.message);
      else setActionError(requestError);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <PageHeader
        title="Swap requests"
        subtitle="Review the swaps students have proposed and decide which can go ahead."
      />

      <CountTabs tabs={TABS} value={tab} onChange={setTab} counts={counts} />
      <ErrorAlert error={error || actionError} />
      <Toast message={notice} onDismiss={() => setNotice("")} />

      {loading ? (
        <SkeletonGrid count={3} />
      ) : visible.length === 0 ? (
        <EmptyState Icon={Inbox} title="Nothing here">
          {EMPTY_COPY[tab]}
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {visible.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              busy={busyId === request.id}
              onAccept={(r) => decide(r, "ACCEPTED")}
              onDecline={setDeclining}
            />
          ))}
        </ul>
      )}

      <ConfirmActionDialog
        open={Boolean(declining)}
        title="Decline this swap?"
        description={
          declining
            ? `${fullName(declining.requester)} will not be able to swap with ${fullName(declining.receiver)} for this request.`
            : ""
        }
        confirmText="Decline swap"
        tone="danger"
        inlineError={declineError}
        confirmDisabled={Boolean(declining && busyId === declining.id)}
        onCancel={() => {
          setDeclining(null);
          setDeclineError("");
        }}
        onConfirm={() => decide(declining, "DECLINED")}
      />
    </section>
  );
}
