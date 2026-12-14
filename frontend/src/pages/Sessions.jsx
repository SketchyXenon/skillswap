// React hooks for state management, lifecycle effects, and memoized functions
import { useCallback, useEffect, useState } from "react";
// Link lets users navigate to other pages (/requests, /matches) without reloading the browser
import { Link } from "react-router-dom";
// Vector icons from Lucide React used for session cards and buttons
import { Calendar, Clock, MapPin, Sparkles, Star, XCircle } from "lucide-react";
// Helper that sends authenticated HTTP requests (GET, POST, PATCH) to the Django backend
import { api } from "../api.js";
// AI status banner, source label, and hook to check if the AI study plan service is active
// AI status banner, source label, and hook to check if the AI study plan service is active
import AIStatusNotice, {
  AIResultSource,
  useAIStatus,
} from "../components/AIStatusNotice.jsx";
// Reusable UI components (cards, confirmation popup, error box, form field wrapper, loading skeleton)
// Reusable UI components (cards, confirmation popup, error box, form field wrapper, loading skeleton)
import {
  Card,
  ConfirmActionDialog,
  Error as ErrorMessage,
  Field,
  SkeletonGrid,
} from "../components/ui.jsx";
// Shared Tailwind CSS button, layout, and status badge styles used across the app
// Shared Tailwind CSS button, layout, and status badge styles used across the app
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  cardBox,
  muted,
  row,
  tagDefault,
  tagInactive,
  tagOk,
  tagWarning,
} from "../components/ui.jsx";

// Converts a UTC timestamp from the database into the local format used by <input type="datetime-local">
function toLocalDateTimeValue(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 16);
}

export default function Sessions() {
  // List of tutoring sessions fetched from the database
  // List of tutoring sessions fetched from the database
  const [sessions, setSessions] = useState([]);
  // Whether the page is currently loading data from the server
  // Whether the page is currently loading data from the server
  const [loading, setLoading] = useState(true);
  // Active status filter tab: 'ALL', 'SCHEDULED', 'DONE', or 'CANCELLED'
  // Active status filter tab: 'ALL', 'SCHEDULED', 'DONE', or 'CANCELLED'
  const [filter, setFilter] = useState("ALL");
  // ID of the session currently open for writing a partner review
  // ID of the session currently open for writing a partner review
  const [reviewing, setReviewing] = useState(null);
  // Star rating (1-5) and optional comment being typed by the user
  // Star rating (1-5) and optional comment being typed by the user
  const [review, setReview] = useState({ rating: "5", comment: "" });
  // API or validation error to display on screen
  // API or validation error to display on screen
  const [error, setError] = useState(null);
  // Green success notification text
  // Green success notification text
  const [notice, setNotice] = useState("");
  // Popup details when asking the user to confirm an action
  // Popup details when asking the user to confirm an action
  const [confirmAction, setConfirmAction] = useState(null);
  // Generated AI study plans keyed by session ID
  // Generated AI study plans keyed by session ID
  const [plans, setPlans] = useState({});
  // Which session's AI study plan box is expanded
  // Which session's AI study plan box is expanded
  const [expandedPlanId, setExpandedPlanId] = useState(null);
  // Which session is waiting for the AI study plan API
  // Which session is waiting for the AI study plan API
  const [planLoadingId, setPlanLoadingId] = useState(null);
  // Errors specific to generating an AI study plan, keyed by session ID
  // Errors specific to generating an AI study plan, keyed by session ID
  const [planErrors, setPlanErrors] = useState({});
  // Whether the backend AI provider or mock fallback is enabled
  // Whether the backend AI provider or mock fallback is enabled
  const { status: aiStatus } = useAIStatus();

  // Fetches all tutoring sessions of the logged-in user from GET /api/sessions/
  // Fetches all tutoring sessions of the logged-in user from GET /api/sessions/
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

  // Runs load() as soon as the Sessions page opens
  // Runs load() as soon as the Sessions page opens
  useEffect(() => {
    load();
  }, [load]);

  // Builds or toggles the AI study plan for a scheduled session
  // Builds or toggles the AI study plan for a scheduled session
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

  // Updates the scheduled date and time of a session
  // Updates the scheduled date and time of a session
  const patch = async (session, body) => {
    if (confirmBusy) return;
    setConfirmAction((current) =>
      current ? { ...current, inlineError: "" } : current,
    );
    setConfirmBusy(true);
    setError(null);
    try {
      await api(`/sessions/${session.id}/`, {
        method: "PATCH",
        body,
        confirmed: true,
      });
      setNotice("Session schedule updated.");
      load();
    } catch (err) {
      setConfirmAction((current) =>
        current ? { ...current, inlineError: err.message } : current,
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  // Marks a session as done or cancels it after confirmation
  // Marks a session as done or cancels it after confirmation
  const act = async (session, action) => {
    if (confirmBusy) return;
    setConfirmAction((current) =>
      current ? { ...current, inlineError: "" } : current,
    );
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
      load();
    } catch (err) {
      setConfirmAction((current) =>
        current ? { ...current, inlineError: err.message } : current,
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  // Sends the 1-5 star rating and feedback comment to POST /api/reviews/
  const submitReview = async (session) => {
    if (confirmBusy) return;
    setConfirmAction((current) =>
      current ? { ...current, inlineError: "" } : current,
    );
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
      // Closes the review form, resets inputs, shows a banner, reloads sessions
      // Closes the review form, resets inputs, shows a banner, reloads sessions
      setReviewing(null);
      setReview({ rating: "5", comment: "" });
      setNotice("Review submitted successfully.");
      load();
    } catch (err) {
      setConfirmAction((current) =>
        current ? { ...current, inlineError: err.message } : current,
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  // Counts for the top summary cards
  // Counts for the top summary cards
  const scheduledCount = sessions.filter(
    (s) => s.status === "SCHEDULED",
  ).length;
  const doneCount = sessions.filter((s) => s.status === "DONE").length;
  const cancelledCount = sessions.filter(
    (s) => s.status === "CANCELLED",
  ).length;

  // Filters which session cards appear depending on the selected tab
  // Filters which session cards appear depending on the selected tab
  const visibleSessions = sessions.filter((s) =>
    filter === "ALL" ? true : s.status === filter,
  );

  return (
    <div>
      {/* Page header */}
      {/* Page header */}
      <div className="mb-6">
        <h1 className="mb-1 text-3xl font-bold tracking-tight text-ink">
          Peer Tutoring Sessions
        </h1>
        <p className={`${muted} m-0 text-sm`}>
          Each accepted swap creates two sessions, one per direction. Completing
          a session updates your streak.
        </p>
      </div>

      {/* Session summary cards without decorative color icons */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${cardBox} p-4`}>
          <div>
            <p
              className={`${muted} m-0 text-xs font-medium uppercase tracking-wider`}
            >
              Scheduled
            </p>
            <p className="m-0 mt-1 text-3xl font-semibold tracking-tight text-ink">
              {scheduledCount}
            </p>
          </div>
        </div>

        <div className={`${cardBox} p-4`}>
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
        </div>

        <div className={`${cardBox} p-4`}>
          <div>
            <p
              className={`${muted} m-0 text-xs font-medium uppercase tracking-wider`}
            >
              Total Sessions
            </p>
            <p className="m-0 mt-1 text-3xl font-semibold tracking-tight text-ink">
              {sessions.length}
            </p>
          </div>
        </div>
      </div>

      {/* AI provider notice and any API error */}
      {/* AI provider notice and any API error */}
      <AIStatusNotice />
      <ErrorMessage error={error} />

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

      {/* Placeholder skeleton cards while fetching sessions */}
      {/* Placeholder skeleton cards while fetching sessions */}
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}

      {/* Empty state when the student has no sessions yet */}
      {/* Empty state when the student has no sessions yet */}
      {!loading && !error && sessions.length === 0 && (
        <div
          className={`${cardBox} mt-6 flex flex-col items-center justify-center px-6 py-12 text-center`}
        >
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

      {/* Shown when the selected filter tab has no matching sessions */}
      {/* Shown when the selected filter tab has no matching sessions */}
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

      {/* Vertical stack of full-width session cards */}
      <div className="mt-5 mb-8 flex flex-col gap-4">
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
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    s.status === "DONE"
                      ? "text-emerald-400"
                      : s.status === "CANCELLED"
                        ? "text-muted"
                        : s.status === "SCHEDULED"
                          ? "text-amber-400"
                          : "text-ink"
                  }`}
                >
                  {s.status}
                </span>
                <span className={`${muted} text-xs font-medium`}>
                  {skillName}
                </span>
              </div>

              {/* Who is teaching which skill */}
              {/* Who is teaching which skill */}
              <p className="mb-3 text-sm">
                <strong>{teacher}</strong> teaches <strong>{skillName}</strong>
              </p>

              {/* Date, duration, and location */}
              {/* Date, duration, and location */}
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

              {/* AI study plan: only while the session is still SCHEDULED */}
              {/* AI study plan: only while the session is still SCHEDULED */}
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
                    <ErrorMessage error={planErrors[s.id]} className="mt-3" />
                  )}
                  {expandedPlanId === s.id && plans[s.id] && (
                    <div className="mt-3 rounded-lg border border-line bg-canvas p-4">
                      <p className="mt-0 mb-0 whitespace-pre-line text-sm leading-relaxed">
                        {plans[s.id].plan}
                      </p>
                      <AIResultSource source={plans[s.id].source} />
                    </div>
                  )}
                </div>
              )}

              {/* Reschedule form and action buttons for scheduled sessions */}
              {s.status === "SCHEDULED" && (
                <form
                  className="flex flex-col gap-3 border-t border-line pt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const selectedTime = e.currentTarget.elements.when.value;
                    const selectedDate = new Date(selectedTime);
                    // Prevents empty or invalid timestamps
                    // Prevents empty or invalid timestamps
                    if (!selectedTime || Number.isNaN(selectedDate.getTime())) {
                      setError(
                        new globalThis.Error(
                          "Choose a valid session date and time.",
                        ),
                      );
                      return;
                    }
                    // Prevents scheduling a session in the past
                    // Prevents scheduling a session in the past
                    if (selectedDate <= new Date()) {
                      setError(
                        new globalThis.Error(
                          "Choose a session time in the future.",
                        ),
                      );
                      return;
                    }
                    const unchangedTime =
                      selectedTime === toLocalDateTimeValue(s.scheduled_at);
                    const scheduledAt = selectedDate.toISOString();
                    // Opens the confirmation popup before sending PATCH /api/sessions/{id}/
                    // Opens the confirmation popup before sending PATCH /api/sessions/{id}/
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

              {/* Rating and review form for completed sessions */}
              {/* Rating and review form for completed sessions */}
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

              {/* Message shown if the session was cancelled */}
              {/* Message shown if the session was cancelled */}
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

      {/* Confirmation popup before saving time, completing, cancelling, or reviewing */}
      {/* Confirmation popup before saving time, completing, cancelling, or reviewing */}
      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        tone={confirmAction?.tone}
        secondConfirmText={confirmAction?.secondConfirmText}
        finalConfirmText={confirmAction?.finalConfirmText}
        confirmDisabled={confirmAction?.confirmDisabled}
        confirmDisabled={confirmAction?.confirmDisabled}
        inlineError={confirmAction?.inlineError}
        cancelText={confirmAction?.cancelText}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const run = confirmAction?.run;
          setConfirmAction(null);
          run?.();
          const run = confirmAction?.run;
          setConfirmAction(null);
          run?.();
        }}
      />
    </div>
  );
}
