<<<<<<< HEAD
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { api } from "../api.js";
import AIStatusNotice, {
  AIResultSource,
  useAIStatus,
} from "../components/AIStatusNotice.jsx";
import {
  Card,
  ConfirmActionDialog,
  Error,
  Field,
  SkeletonGrid,
  Toast,
} from "../components/ui.jsx";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  cardBox,
  grid,
  muted,
  row,
  tagDefault,
  tagInactive,
  tagOk,
  tagWarning,
} from "../components/ui.jsx";
=======
// React hooks for state management, lifecycle effects, and memoized functions
import { useCallback, useEffect, useState } from 'react'
// Link lets users navigate to other pages (/requests, /matches) without reloading the browser
import { Link } from 'react-router-dom'
// Vector icons from Lucide React used for session cards, stats, and buttons
import {
    ArrowRightLeft,
    Calendar,
    CheckCircle2,
    Clock,
    MapPin,
    Sparkles,
    Star,
    XCircle,
} from 'lucide-react'
// Helper function that sends authenticated HTTP requests (GET, POST, PATCH) to our Django backend
import { api } from '../api.js'
// AI status banner, source label, and hook to check if the AI study plan service is active
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
// Reusable UI components (cards, confirmation popup, error box, form field wrapper, loading skeleton)
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid } from '../components/ui.jsx'
// Shared Tailwind CSS button, layout, and status badge styles used across the app
import {
    btnDanger,
    btnPrimary,
    btnSecondary,
    cardBox,
    grid,
    muted,
    row,
    tagDefault,
    tagInactive,
    tagOk,
    tagWarning,
} from '../components/ui.jsx'
>>>>>>> 12762bc3a4e10b9ed15f2b59be843cf644282467

// Converts a UTC timestamp from the database into the user's local date and time format for the <input type="datetime-local"> box
function toLocalDateTimeValue(timestamp) {
<<<<<<< HEAD
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 16);
}

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [reviewing, setReviewing] = useState(null);
  const [review, setReview] = useState({ rating: "5", comment: "" });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [plans, setPlans] = useState({});
  const [expandedPlanId, setExpandedPlanId] = useState(null);
  const [planLoadingId, setPlanLoadingId] = useState(null);
  const [planErrors, setPlanErrors] = useState({});
  const { status: aiStatus } = useAIStatus();

  // fetches all tutoring sessions from the backend
  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setSessions(await api("/sessions/"));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
=======
    const date = new Date(timestamp)
    if (Number.isNaN(date.getTime())) return ''
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    return localDate.toISOString().slice(0, 16)
}

export default function Sessions() {
    // Stores the list of tutoring sessions fetched from the database
    const [sessions, setSessions] = useState([])
    // Tracks whether the page is currently loading data from the server
    const [loading, setLoading] = useState(true)
    // Tracks which status filter tab is active ('ALL', 'SCHEDULED', 'DONE', or 'CANCELLED')
    const [filter, setFilter] = useState('ALL')
    // Stores the ID of the session currently open for writing a partner review
    const [reviewing, setReviewing] = useState(null)
    // Holds the star rating (1–5) and optional feedback comment being typed by the user
    const [review, setReview] = useState({ rating: '5', comment: '' })
    // Stores any API or validation error message to display on screen
    const [error, setError] = useState(null)
    // Stores green success notifications (e.g., when a session is updated, completed, or reviewed)
    const [notice, setNotice] = useState('')
    // Holds the popup details when asking the user to confirm saving time, completing, cancelling, or submitting a review
    const [confirmAction, setConfirmAction] = useState(null)
    // Stores generated AI study plans keyed by session ID so they don't have to be fetched twice
    const [plans, setPlans] = useState({})
    // Tracks which session's AI study plan box is currently expanded on screen
    const [expandedPlanId, setExpandedPlanId] = useState(null)
    // Tracks which session is currently waiting for the AI study plan API to respond
    const [planLoadingId, setPlanLoadingId] = useState(null)
    // Stores any error messages specific to generating an AI study plan for a session
    const [planErrors, setPlanErrors] = useState({})
    // Checks whether the backend AI provider or mock fallback is enabled
    const { status: aiStatus } = useAIStatus()

    // Fetches all tutoring sessions belonging to the logged-in user from GET /api/sessions/
    const load = useCallback(async () => {
        setError(null)
        setLoading(true)
        try {
            setSessions(await api('/sessions/'))
        } catch (err) {
            setError(err)
        } finally {
            setLoading(false)
        }
    }, [])

    // Runs load() automatically as soon as the Sessions page opens
    useEffect(() => {
        load()
    }, [load])

>>>>>>> 12762bc3a4e10b9ed15f2b59be843cf644282467

  // builds or toggles the AI study plan for a scheduled session
  const getPlan = async (sessionId) => {
    if (planLoadingId === sessionId) return;
    if (plans[sessionId]) {
      setExpandedPlanId((current) =>
        current === sessionId ? null : sessionId,
      );
      return;
    }
    setPlanLoadingId(sessionId);
    setPlanErrors((current) => ({ ...current, [sessionId]: null }));
    try {
      const result = await api(`/ai/sessions/${sessionId}/plan/`);
      setPlans((current) => ({ ...current, [sessionId]: result }));
      setExpandedPlanId(sessionId);
    } catch (err) {
      setPlanErrors((current) => ({ ...current, [sessionId]: err }));
    } finally {
      setPlanLoadingId(null);
    }
  };

  // updates the scheduled date and time of a session
  const patch = async (session, body) => {
    if (confirmBusy) return;
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current);
    setConfirmBusy(true);
    setError(null);
    try {
      await api(`/sessions/${session.id}/`, {
        method: "PATCH",
        body,
        confirmed: true,
      });
      setNotice("Session schedule updated.");
      setConfirmAction(null);
      load();
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current);
    } finally {
      setConfirmBusy(false);
    }
  };

  // marks a session as done or cancels it after confirmation
  const act = async (session, action) => {
    if (confirmBusy) return;
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current);
    setConfirmBusy(true);
    setError(null);
    try {
      const confirmationPhrase =
        action === "cancel" ? "CANCEL" : action === "done" ? "DONE" : undefined;
      await api(`/sessions/${session.id}/${action}/`, {
        method: "POST",
        body: confirmationPhrase
          ? { confirmation_phrase: confirmationPhrase }
          : undefined,
        confirmed: true,
      });
      setNotice(
        action === "done"
          ? "Session marked complete! Your learning streak and achievements were updated."
          : "Session cancelled.",
      );
      setConfirmAction(null);
      load();
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current);
    } finally {
      setConfirmBusy(false);
    }
  };

<<<<<<< HEAD
  // sends the star rating and feedback for a finished session
  const submitReview = async (session) => {
    if (confirmBusy) return;
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current);
    setConfirmBusy(true);
    setError(null);
    try {
      await api("/reviews/", {
        method: "POST",
        body: {
          session: session.id,
          rating: Number(review.rating),
          comment: review.comment,
        },
        confirmed: true,
      });
      setReviewing(null);
      setReview({ rating: "5", comment: "" });
      setNotice("Review submitted successfully.");
      setConfirmAction(null);
      load();
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current);
    } finally {
      setConfirmBusy(false);
    }
  };

  // counts for the top summary cards
  const scheduledCount = sessions.filter(
    (s) => s.status === "SCHEDULED",
  ).length;
  const doneCount = sessions.filter((s) => s.status === "DONE").length;
  const cancelledCount = sessions.filter(
    (s) => s.status === "CANCELLED",
  ).length;

  // filters the session cards based on which tab is clicked
  const visibleSessions = sessions.filter((s) =>
    filter === "ALL" ? true : s.status === filter,
  );

  return (
    <div>
      {/* page title and description */}
      <div className="mb-6">
        <h1 className="mb-1 text-3xl font-bold tracking-tight text-ink">
          Peer Tutoring Sessions
        </h1>
        <p className={`${muted} m-0 text-sm`}>
          Each accepted swap creates two sessions, one per direction. Completing
          a session updates your streak.
        </p>
      </div>

      {/* top summary cards for upcoming, completed, and total swaps */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${cardBox} flex items-center justify-between p-4`}>
          <div>
            <p
              className={`${muted} m-0 text-xs font-medium uppercase tracking-wider`}
            >
              Upcoming
            </p>
            <p className="m-0 mt-1 text-3xl font-semibold tracking-tight text-ink">
              {scheduledCount}
            </p>
          </div>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
            <Calendar size={20} />
          </span>
        </div>

        <div className={`${cardBox} flex items-center justify-between p-4`}>
          <div>
            <p
              className={`${muted} m-0 text-xs font-medium uppercase tracking-wider`}
            >
              Completed
            </p>
            <p className="m-0 mt-1 text-3xl font-semibold tracking-tight text-ink">
              {doneCount}
            </p>
          </div>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <CheckCircle2 size={20} />
          </span>
        </div>

        <div className={`${cardBox} flex items-center justify-between p-4`}>
          <div>
            <p
              className={`${muted} m-0 text-xs font-medium uppercase tracking-wider`}
            >
              Total Swaps
            </p>
            <p className="m-0 mt-1 text-3xl font-semibold tracking-tight text-ink">
              {sessions.length}
            </p>
          </div>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <ArrowRightLeft size={20} />
          </span>
        </div>
      </div>

      <AIStatusNotice />
      <Error error={error} />

      <Toast message={notice} onDismiss={() => setNotice("")} />

      {/* filter buttons to switch between all, scheduled, completed, and cancelled */}
      {!loading && sessions.length > 0 && (
        <div className="mt-4 mb-5 flex flex-wrap gap-2">
          {[
            ["ALL", `All (${sessions.length})`],
            ["SCHEDULED", `Scheduled (${scheduledCount})`],
            ["DONE", `Completed (${doneCount})`],
            ["CANCELLED", `Cancelled (${cancelledCount})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={filter === key ? btnPrimary : btnSecondary}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* loading skeleton while fetching sessions */}
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}

      {/* empty state card when the student has no sessions yet */}
      {!loading && !error && sessions.length === 0 && (
        <div
          className={`${cardBox} mt-6 flex flex-col items-center justify-center px-6 py-12 text-center`}
        >
          <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Calendar size={24} />
          </span>
          <h3 className="m-0 text-lg font-bold">
            No tutoring sessions scheduled yet
          </h3>
          <p className={`${muted} mx-auto mt-2 mb-6 max-w-[440px] text-sm`}>
            Once you accept an incoming swap request (or a peer accepts yours),
            both teaching sessions will appear here automatically.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/requests" className={`${btnPrimary} no-underline`}>
              Check Swap Requests
            </Link>
            <Link to="/matches" className={`${btnSecondary} no-underline`}>
              Find Skill Matches
            </Link>
          </div>
        </div>
      )}

      {/* message when a filter tab has zero matching sessions */}
      {!loading &&
        !error &&
        sessions.length > 0 &&
        visibleSessions.length === 0 && (
          <div className={`${cardBox} mt-4 p-8 text-center`}>
            <p className={`${muted} m-0`}>
              No sessions found under this filter.
            </p>
          </div>
        )}

      {/* grid of session cards */}
      <div className={`${grid} mt-4 mb-8`}>
        {visibleSessions.map((s) => {
          const swap = s.swap_request;
          const teacher =
            s.direction === "REQUESTER_TEACHES"
              ? swap.requester
              : swap.receiver;
          const skillName =
            s.direction === "REQUESTER_TEACHES"
              ? swap.offered_offer.skill.name
              : swap.requested_offer.skill.name;

          return (
            <Card key={s.id} title={`${swap.requester} ↔ ${swap.receiver}`}>
              {/* status tag and skill badge */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={
                    s.status === "DONE"
                      ? tagOk
                      : s.status === "CANCELLED"
                        ? tagInactive
                        : s.status === "SCHEDULED"
                          ? tagWarning
                          : tagDefault
                  }
                >
                  {s.status}
                </span>
                <span className="rounded-md bg-canvas px-2.5 py-1 text-xs font-semibold text-accent">
                  {skillName}
                </span>
              </div>

              <p className="mb-3 text-sm">
                <strong>{teacher}</strong> teaches <strong>{skillName}</strong>
              </p>

              {/* date, duration, and location details */}
              <div className={`${muted} mb-4 flex flex-col gap-1.5 text-xs`}>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={14} />
                  {new Date(s.scheduled_at).toLocaleString()}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} />
                  {s.duration_mins} minutes
                </span>
                {s.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} />
                    {s.location}
                  </span>
                )}
              </div>

              {/* AI study plan button for upcoming sessions */}
              {s.status === "SCHEDULED" && (
                <div className="mb-3">
                  <button
                    type="button"
                    className={`${btnSecondary} inline-flex w-full items-center justify-center gap-1.5`}
                    disabled={
                      planLoadingId === s.id ||
                      (aiStatus &&
                        !aiStatus.chat_enabled &&
                        !aiStatus.mock_fallback)
                    }
                    onClick={() => getPlan(s.id)}
                  >
                    <Sparkles size={15} />
                    {planLoadingId === s.id
                      ? "Building study plan…"
                      : expandedPlanId === s.id
                        ? "Hide study plan"
                        : "Build AI study plan"}
                  </button>
                  {planErrors[s.id] && (
                    <Error error={planErrors[s.id]} className="mt-3" />
                  )}
                  {expandedPlanId === s.id && plans[s.id] && (
                    <div className="mt-3 rounded-lg border border-line bg-canvas p-4">
                      <p className="mt-0 mb-0 whitespace-pre-line text-sm leading-relaxed">
                        {plans[s.id].plan}
                      </p>
                      <AIResultSource source={plans[s.id].source} />
                    </div>
                  )}
=======
    // Sends the student's 1–5 star rating and feedback comment to POST /api/reviews/ when a session is finished
    const submitReview = async (session) => {
        setError(null)
        try {
            // Sends the review data to the backend database
            await api('/reviews/', {
                method: 'POST',
                body: { session: session.id, rating: Number(review.rating), comment: review.comment },
                confirmed: true,
            })
            // Closes the review form, resets the inputs, shows a success banner, and reloads the sessions list
            setReviewing(null)
            setReview({ rating: '5', comment: '' })
            setNotice('Review submitted successfully.')
            load()
        } catch (err) {
            // Displays an error message if saving the review fails
            setError(err)
        }
    }

    // Uses JavaScript .filter() to count how many sessions are Scheduled, Done, or Cancelled for the top summary cards
    const scheduledCount = sessions.filter((s) => s.status === 'SCHEDULED').length
    const doneCount = sessions.filter((s) => s.status === 'DONE').length
    const cancelledCount = sessions.filter((s) => s.status === 'CANCELLED').length

    // Filters which session cards appear on screen depending on the selected tab ('ALL' shows everything)
    const visibleSessions = sessions.filter((s) => (filter === 'ALL' ? true : s.status === filter))

    return (
        <div>
            {/* Page header explaining that each accepted swap creates two tutoring sessions (one per teaching direction) */}
            <div className="mb-6">
                <h1 className="mb-1 text-3xl font-bold tracking-tight text-ink">
                    Peer Tutoring Sessions
                </h1>
                <p className={`${muted} m-0 text-sm`}>
                    Each accepted swap creates two sessions, one per direction. Completing a session updates your streak.
                </p>
            </div>

            {/* Top summary cards in a single horizontal row without icons */}
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={`${cardBox} rounded-2xl p-6`}>
                    <p className={`${muted} m-0 text-sm font-medium`}>Upcoming</p>
                    <p className="m-0 mt-3 text-4xl font-bold tracking-tight text-ink">{scheduledCount}</p>
                    <p className={`${muted} m-0 mt-1 text-xs`}>Scheduled tutoring sessions</p>
>>>>>>> 12762bc3a4e10b9ed15f2b59be843cf644282467
                </div>

<<<<<<< HEAD
              {/* reschedule form and action buttons for scheduled sessions */}
              {s.status === "SCHEDULED" && (
                <form
                  className="flex flex-col gap-3 border-t border-line pt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const selectedTime = e.currentTarget.elements.when.value;
                    const selectedDate = new Date(selectedTime);
                    if (!selectedTime || Number.isNaN(selectedDate.getTime())) {
                      setError(
                        new Error("Choose a valid session date and time."),
                      );
                      return;
                    }
                    if (selectedDate <= new Date()) {
                      setError(
                        new Error("Choose a session time in the future."),
                      );
                      return;
                    }
                    const unchangedTime =
                      selectedTime === toLocalDateTimeValue(s.scheduled_at);
                    const scheduledAt = selectedDate.toISOString();
                    setConfirmAction({
                      title: "Save this session time?",
                      description: unchangedTime
                        ? "Choose a different date or time before saving."
                        : `Move this session to ${new Date(scheduledAt).toLocaleString()}. Both participants will see the updated time.`,
                      confirmText: "Save new time",
                      confirmDisabled: unchangedTime,
                      inlineError: unchangedTime
                        ? "The session time has not changed."
                        : "",
                      cancelText: "Edit again",
                      run: () => patch(s, { scheduled_at: scheduledAt }),
                    });
                  }}
=======
                <div className={`${cardBox} rounded-2xl p-6`}>
                    <p className={`${muted} m-0 text-sm font-medium`}>Completed</p>
                    <p className="m-0 mt-3 text-4xl font-bold tracking-tight text-ink">{doneCount}</p>
                    <p className={`${muted} m-0 mt-1 text-xs`}>Finished skill exchanges</p>
                </div>

                <div className={`${cardBox} rounded-2xl p-6`}>
                    <p className={`${muted} m-0 text-sm font-medium`}>Total Swaps</p>
                    <p className="m-0 mt-3 text-4xl font-bold tracking-tight text-ink">{sessions.length}</p>
                    <p className={`${muted} m-0 mt-1 text-xs`}>All recorded sessions</p>
                </div>
            </div>

            {/* Shows a notice if the AI study plan provider is offline, plus any API error box */}
            <AIStatusNotice />
            <Error error={error} />

            {/* Green confirmation banner shown after updating a schedule, finishing a session, or submitting a review */}
            {notice && (
                <div className="my-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-400">
                    <CheckCircle2 size={16} />
                    <span>{notice}</span>
                </div>
            )}

            {/* Status filter tabs: highlights the active tab (btnPrimary) and updates the filter state when clicked */}
            {!loading && sessions.length > 0 && (
                <div className="mt-4 mb-5 flex flex-wrap gap-2">
                    {[
                        ['ALL', `All (${sessions.length})`],
                        ['SCHEDULED', `Scheduled (${scheduledCount})`],
                        ['DONE', `Completed (${doneCount})`],
                        ['CANCELLED', `Cancelled (${cancelledCount})`],
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setFilter(key)}
                            className={filter === key ? btnPrimary : btnSecondary}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            {/* Shows 3 placeholder skeleton cards while the app is fetching sessions from the backend */}
            {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}

            {/* Empty state card: displays a friendly guide and quick links when the student has zero sessions yet */}
            {!loading && !error && sessions.length === 0 && (
                <div className={`${cardBox} mt-6 flex flex-col items-center justify-center px-6 py-12 text-center`}>
                    
                    <h3 className="m-0 text-lg font-bold">No tutoring sessions scheduled yet</h3>
                    <p className={`${muted} mx-auto mt-2 mb-6 max-w-[440px] text-sm`}>
                        Once you accept an incoming swap request (or a peer accepts yours), both teaching sessions will appear here automatically.
                    </p>
                    {/* React Router Link buttons that take the user straight to Swap Requests or AI Matches */}
                    <div className="flex flex-wrap justify-center gap-3">
                        <Link to="/requests" className={`${btnPrimary} no-underline`}>
                            Check Swap Requests
                        </Link>
                        <Link to="/matches" className={`${btnSecondary} no-underline`}>
                            Find Skill Matches
                        </Link>
                    </div>
                </div>
            )}

            {/* Shown when the user has sessions, but none match the selected filter tab (e.g., Cancelled) */}
            {!loading && !error && sessions.length > 0 && visibleSessions.length === 0 && (
                <div className={`${cardBox} mt-4 p-8 text-center`}>
                    <p className={`${muted} m-0`}>No sessions found under this filter.</p>
                </div>
            )}

          
            {/* Vertical stack of full-width session cards */}
            <div className="mt-4 mb-8 flex flex-col gap-4">
                {visibleSessions.map((s) => {
                    const swap = s.swap_request
                    const teacher = s.direction === 'REQUESTER_TEACHES' ? swap.requester : swap.receiver
                    const skillName =
                        s.direction === 'REQUESTER_TEACHES'
                            ? swap.offered_offer.skill.name
                            : swap.requested_offer.skill.name

                    return (
                        <Card key={s.id} title={`${swap.requester} ↔ ${swap.receiver}`}>
            

                            {/* Top row inside each card: color-coded status badge (Scheduled/Done/Cancelled) and skill tag */}
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <span
                                    className={
                                        s.status === 'DONE'
                                            ? tagOk
                                            : s.status === 'CANCELLED'
                                                ? tagInactive
                                                : s.status === 'SCHEDULED'
                                                    ? tagWarning
                                                    : tagDefault
                                    }
                                >
                                    {s.status}
                                </span>
                                <span className="rounded-md bg-canvas px-2.5 py-1 text-xs font-semibold text-accent">
                                    {skillName}
                                </span>
                            </div>

                            {/* Displays which student is teaching which skill in this session */}
                            <p className="mb-3 text-sm">
                                <strong>{teacher}</strong> teaches <strong>{skillName}</strong>
                            </p>

                            {/* Session schedule metadata: formatted local date/time, duration in minutes, and location */}
                            <div className={`${muted} mb-4 flex flex-col gap-1.5 text-xs`}>
                                <span className="inline-flex items-center gap-1.5">
                                    <Calendar size={14} />
                                    {new Date(s.scheduled_at).toLocaleString()}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Clock size={14} />
                                    {s.duration_mins} minutes
                                </span>
                                {s.location && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin size={14} />
                                        {s.location}
                                    </span>
                                )}
                            </div>

                            {/* AI Study Plan feature: only available while the session is still SCHEDULED */}
                            {s.status === 'SCHEDULED' && (
                                <div className="mb-3">
                                    {/* Calls getPlan(s.id) to fetch or toggle the AI-generated tutoring outline */}
                                    <button
                                        type="button"
                                        className={`${btnSecondary} inline-flex w-full items-center justify-center gap-1.5`}
                                        disabled={planLoadingId === s.id || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)}
                                        onClick={() => getPlan(s.id)}
                                    >
                                        <Sparkles size={15} />
                                        {planLoadingId === s.id
                                            ? 'Building study plan…'
                                            : expandedPlanId === s.id
                                                ? 'Hide study plan'
                                                : 'Build AI study plan'}
                                    </button>
                                    {/* Shows any AI error or displays the generated study plan box when expanded */}
                                    {planErrors[s.id] && <Error error={planErrors[s.id]} className="mt-3" />}
                                    {expandedPlanId === s.id && plans[s.id] && (
                                        <div className="mt-3 rounded-lg border border-line bg-canvas p-4">
                                            <p className="mt-0 mb-0 whitespace-pre-line text-sm leading-relaxed">{plans[s.id].plan}</p>
                                            <AIResultSource source={plans[s.id].source} />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Reschedule form: validates that the chosen date is valid and in the future before confirming */}
                            {s.status === 'SCHEDULED' && (
                                <form
                                    className="flex flex-col gap-3 border-t border-line pt-3"
                                    onSubmit={(e) => {
                                        e.preventDefault()
                                        const selectedTime = e.currentTarget.elements.when.value
                                        const selectedDate = new Date(selectedTime)
                                        // Prevents empty or invalid timestamps
                                        if (!selectedTime || Number.isNaN(selectedDate.getTime())) {
                                            setError(new Error('Choose a valid session date and time.'))
                                            return
                                        }
                                        // Prevents scheduling a tutoring session in the past
                                        if (selectedDate <= new Date()) {
                                            setError(new Error('Choose a session time in the future.'))
                                            return
                                        }
                                        const scheduledAt = selectedDate.toISOString()
                                        // Opens the confirmation popup before sending PATCH /api/sessions/{id}/
                                        setConfirmAction({
                                            title: 'Save this session time?',
                                            description: `Move this session to ${new Date(scheduledAt).toLocaleString()}. Both participants will see the updated time.`,
                                            confirmText: 'Save new time',
                                            run: () => patch(s, { scheduled_at: scheduledAt }),
                                        })
                                    }}

>>>>>>> 12762bc3a4e10b9ed15f2b59be843cf644282467
                >
                  <Field label="Reschedule Date & Time">
                    <input
                      type="datetime-local"
                      name="when"
                      required
                      defaultValue={toLocalDateTimeValue(s.scheduled_at)}
                    />
                  </Field>
                  <div className={row}>
                    <button className={btnPrimary} type="submit">
                      Save time
                    </button>
                    <button
                      type="button"
                      className={btnPrimary}
                      onClick={() =>
                        setConfirmAction({
                          title: "Mark this session complete?",
                          description:
                            "Record this session as completed for both participants. Their streaks and achievements will update, and this record cannot be reversed.",
                          confirmText: "Continue to final check",
                          secondConfirmText: "DONE",
                          finalConfirmText: "Mark complete",
                          run: () => act(s, "done"),
                        })
                      }
                    >
                      Mark done
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() =>
                        setConfirmAction({
                          title: "Cancel this session?",
                          description:
                            "Cancel this teaching session for both participants. The other direction stays scheduled. If either session is already complete, cancellation is not allowed. This cannot be undone.",
                          confirmText: "Continue to final check",
                          secondConfirmText: "CANCEL",
                          finalConfirmText: "Cancel session",
                          run: () => act(s, "cancel"),
                        })
                      }
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* rating and review form for completed sessions */}
              {s.status === "DONE" &&
                (reviewing === s.id ? (
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <Field label="Rating">
                      <select
                        value={review.rating}
                        onChange={(e) =>
                          setReview({ ...review, rating: e.target.value })
                        }
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} star{n > 1 ? "s" : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Comment (optional)">
                      <textarea
                        rows={2}
                        placeholder="Share what went well during your session..."
                        value={review.comment}
                        onChange={(e) =>
                          setReview({ ...review, comment: e.target.value })
                        }
                      />
                    </Field>
                    <div className={row}>
                      <button
                        type="button"
                        className={btnPrimary}
                        onClick={() =>
                          setConfirmAction({
                            title: "Submit this review?",
                            description: `Submit your ${review.rating}-star rating${
                              review.comment.trim() ? " and comment" : ""
                            } for your partner. They can see this feedback, and it cannot be edited after submission.`,
                            confirmText: "Submit review",
                            run: () => submitReview(s),
                          })
                        }
                      >
                        Submit review
                      </button>
                      <button
                        type="button"
                        className={btnSecondary}
                        onClick={() => setReviewing(null)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`${btnPrimary} inline-flex w-full items-center justify-center gap-1.5`}
                    onClick={() => setReviewing(s.id)}
                  >
                    <Star size={15} />
                    Review your partner
                  </button>
                ))}

              {/* message shown if the session was cancelled */}
              {s.status === "CANCELLED" && (
                <p
                  className={`${muted} mt-2 inline-flex items-center gap-1.5 text-xs`}
                >
                  <XCircle size={14} />
                  This session was cancelled.
                </p>
              )}
            </Card>
          );
        })}
      </div>

      {/* confirmation popup before saving time, completing, cancelling, or submitting a review */}
      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        tone={confirmAction?.tone}
        secondConfirmText={confirmAction?.secondConfirmText}
        finalConfirmText={confirmAction?.finalConfirmText}
        confirmDisabled={confirmBusy || confirmAction?.confirmDisabled}
        inlineError={confirmAction?.inlineError}
        cancelDisabled={confirmBusy}
        cancelText={confirmAction?.cancelText}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          confirmAction?.run?.();
        }}
      />
    </div>
  );
}
