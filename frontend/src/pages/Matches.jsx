import { useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../api.js";
import AIStatusNotice, {
  AIResultSource,
  useAIStatus,
} from "../components/AIStatusNotice.jsx";
import {
  ConfirmActionDialog,
  Error,
  Field,
  SkeletonGrid,
  Toast,
  muted,
} from "../components/ui.jsx";

const btnBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] px-5 py-2.5 text-[15px] font-bold no-underline transition disabled:cursor-not-allowed disabled:opacity-60";
const btnSolid = `${btnBase} border border-[#2563eb] bg-[#2563eb] text-white shadow-[0_3px_0_#1d4ed8] hover:border-[#1d4ed8] hover:bg-[#1d4ed8]`;
const btnOutline = `${btnBase} border-[1.5px] border-[#2563eb] bg-card text-[#1d4ed8] hover:bg-accent/10 dark:border-accent dark:text-accent`;
const btnWhite = `${btnBase} border border-white bg-white text-[#1d4ed8] shadow-[0_3px_0_rgba(6,24,38,0.35)] hover:bg-white dark:border-[#2563eb] dark:bg-[#2563eb] dark:text-white dark:shadow-[0_3px_0_#1d4ed8] dark:hover:bg-[#1d4ed8]`;
const btnGhostWhite = `${btnBase} border-[1.5px] border-white bg-transparent text-white hover:bg-white/10`;
const fieldCls =
  "w-full rounded-[10px] border-[1.5px] border-muted px-3.5 py-2.5 text-base focus:border-accent";

function splitUser(user = "") {
  const m = /^(.*?)\s*\((.+)\)$/.exec(user);
  return m
    ? { name: m[1], id: m[2] }
    : { name: user.replace(/\s*\(\s*\)\s*$/, ""), id: "" };
}

function ScoreRing({ pct, featured }) {
  const size = featured ? 150 : 84;
  const r = featured ? 62 : 34;
  const sw = featured ? 12 : 8;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Text similarity ${pct}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={featured ? "text-white" : "text-accent"}
        aria-hidden="true"
      >
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity=".22"
          strokeWidth={sw}
        />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct / 100)}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </svg>
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center ${featured ? "text-white" : "text-ink"}`}
      >
        <span
          className={`${featured ? "text-[2.1rem]" : "text-xl"} font-extrabold leading-none`}
        >
          {pct}%
        </span>
        <span
          className={`${featured ? "text-[13px]" : "text-[11px]"} font-semibold ${featured ? "opacity-90" : "text-muted"}`}
        >
          similar
        </span>
      </div>
    </div>
  );
}

export default function Matches() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [explanations, setExplanations] = useState({});
  const [expandedId, setExpandedId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [explanationErrors, setExplanationErrors] = useState({});
  const { status: aiStatus } = useAIStatus();

  const [myOffers, setMyOffers] = useState([]);
  const [requestingId, setRequestingId] = useState(null);
  const [requestForm, setRequestForm] = useState({
    offered_offer: "",
    message: "",
  });
  const [sendingId, setSendingId] = useState(null);
  const [requestErrors, setRequestErrors] = useState({});
  const [sentIds, setSentIds] = useState([]);
  const [notice, setNotice] = useState("");
  const [pendingRequestId, setPendingRequestId] = useState(null);

  const load = useCallback(() => {
    Promise.all([api("/recommendations/"), api("/offers/?mine=1")])
      .then(([matchList, offerList]) => {
        setMatches(matchList);
        setMyOffers(offerList.filter((o) => o.is_active));
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const explainMatch = async (offerId) => {
    if (loadingId === offerId) return;
    if (explanations[offerId]) {
      setExpandedId((current) => (current === offerId ? null : offerId));
      return;
    }
    setLoadingId(offerId);
    setExplanationErrors((current) => ({ ...current, [offerId]: null }));
    try {
      const result = await api(`/ai/recommendations/${offerId}/explanation/`);
      setExplanations((current) => ({ ...current, [offerId]: result }));
      setExpandedId(offerId);
    } catch (err) {
      setExplanationErrors((current) => ({ ...current, [offerId]: err }));
    } finally {
      setLoadingId(null);
    }
  };

  const openRequestForm = (offerId) => {
    setNotice("");
    setRequestErrors((current) => ({ ...current, [offerId]: null }));
    setRequestForm({
      offered_offer: myOffers[0] ? String(myOffers[0].id) : "",
      message: "",
    });
    setRequestingId((current) => (current === offerId ? null : offerId));
  };

  const sendRequest = (event, requestedOfferId) => {
    event.preventDefault();
    if (sendingId) return;
    setPendingRequestId(requestedOfferId);
  };

  const performSendRequest = async () => {
    const requestedOfferId = pendingRequestId;
    if (!requestedOfferId || sendingId) return;
    setSendingId(requestedOfferId);
    setRequestErrors((current) => ({ ...current, [requestedOfferId]: null }));
    try {
      await api("/swap-requests/", {
        method: "POST",
        body: {
          offered_offer_id: Number(requestForm.offered_offer),
          requested_offer_id: requestedOfferId,
          message: requestForm.message,
        },
        confirmed: true,
      });
      setSentIds((current) => [...current, requestedOfferId]);
      setRequestingId(null);
      setPendingRequestId(null);
      setNotice("Swap request sent. Check the Sent tab on the Requests page.");
    } catch (err) {
      setRequestErrors((current) => ({ ...current, [requestedOfferId]: err }));
    } finally {
      setSendingId(null);
    }
  };

  // The request form and the explanation open inside the card, same logic as before.
  const renderPanels = (offer) => (
    <>
      {requestingId === offer.id && (
        <form
          onSubmit={(e) => sendRequest(e, offer.id)}
          className="mt-1 flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4 text-ink"
        >
          {myOffers.length === 0 ? (
            <p className={`${muted} m-0`}>
              A swap needs something to give back. Post an offer on the Offers
              page first, then come back here.
            </p>
          ) : (
            <>
              <Field label="What will you teach in return?">
                <select
                  required
                  className={fieldCls}
                  value={requestForm.offered_offer}
                  onChange={(e) =>
                    setRequestForm({
                      ...requestForm,
                      offered_offer: e.target.value,
                    })
                  }
                >
                  {myOffers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.skill.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Message (optional)">
                <textarea
                  rows={2}
                  maxLength={300}
                  className={fieldCls}
                  value={requestForm.message}
                  onChange={(e) =>
                    setRequestForm({ ...requestForm, message: e.target.value })
                  }
                  placeholder="Hi! I'd love to swap skills with you."
                />
              </Field>
              <div>
                <button
                  className={btnSolid}
                  type="submit"
                  disabled={sendingId === offer.id}
                >
                  {sendingId === offer.id ? "Sending…" : "Send request"}
                </button>
              </div>
            </>
          )}
          {requestErrors[offer.id] && (
            <Error error={requestErrors[offer.id]} className="mb-0" />
          )}
        </form>
      )}
      {explanationErrors[offer.id] && (
        <Error error={explanationErrors[offer.id]} className="mb-0 mt-1" />
      )}
      {expandedId === offer.id && explanations[offer.id] && (
        <div className="mt-1 rounded-xl border border-line bg-canvas p-4 text-ink">
          <p className="m-0 leading-relaxed">
            {explanations[offer.id].explanation}
          </p>
          <AIResultSource source={explanations[offer.id].source} />
        </div>
      )}
    </>
  );

  const renderMatch = (match, index) => {
    const offer = match.offer;
    const featured = index === 0;
    const pct = Math.round(match.similarity_score * 100);
    const sent = sentIds.includes(offer.id);
    const { name, id } = splitUser(offer.user);
    const explainDisabled =
      loadingId === offer.id ||
      (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback);

    const requestLabel = sent
      ? "Request sent"
      : requestingId === offer.id
        ? "Close"
        : "Request swap";
    const explainLabel =
      loadingId === offer.id
        ? "Explaining…"
        : expandedId === offer.id
          ? "Hide explanation"
          : "Explain this match";

    const buttons = (
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={featured ? btnWhite : btnSolid}
          aria-expanded={requestingId === offer.id}
          disabled={sent}
          onClick={() => openRequestForm(offer.id)}
        >
          {requestLabel}
        </button>
        <button
          type="button"
          className={featured ? btnGhostWhite : btnOutline}
          aria-expanded={expandedId === offer.id}
          disabled={explainDisabled}
          onClick={() => explainMatch(offer.id)}
        >
          {explainLabel}
        </button>
      </div>
    );

    const person = (
      <div className="flex items-center gap-3">
        <span
          className={`flex h-[42px] w-[42px] items-center justify-center rounded-full font-bold ${
            featured
              ? "bg-white/20 text-white"
              : "bg-accent-soft text-accent-dark dark:bg-accent/15 dark:text-accent"
          }`}
          aria-hidden="true"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="text-[15px] leading-snug">
          <strong className={featured ? "text-white" : "text-ink"}>
            {name}
            {id && ` · ${id}`}
          </strong>
          <br />
          <span className={featured ? "opacity-90" : muted}>
            Offers this skill
          </span>
        </span>
      </div>
    );

    if (featured) {
      return (
        <section
          key={match.id}
          aria-label="Top match"
          className="relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-transparent bg-brand-deep p-8 text-white shadow-card-lg dark:border-line dark:bg-card dark:bg-none dark:shadow-card"
        >
          <svg
            className="pointer-events-none absolute -bottom-28 -right-16 text-white opacity-15"
            width="360"
            height="360"
            viewBox="0 0 360 360"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="180" cy="180" r="60" />
            <circle cx="180" cy="180" r="110" />
            <circle cx="180" cy="180" r="170" />
          </svg>
          <div className="relative flex flex-wrap items-center justify-between gap-8">
            <div className="flex max-w-[34rem] flex-col items-start gap-3">
              <span className="rounded-full bg-white/20 px-3.5 py-1 text-sm font-bold">
                #1 Top match
              </span>
              <h2 className="m-0 text-4xl font-extrabold leading-tight">
                {offer.skill.name}
              </h2>
              <p className="m-0 text-[17px] leading-relaxed opacity-90">
                {offer.description}
              </p>
              <div className="mt-1">{person}</div>
              <div className="mt-2.5">{buttons}</div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <ScoreRing pct={pct} featured />
              <span className="text-[13px] font-semibold opacity-90">
                Match Similarity
              </span>
            </div>
          </div>
          <div className="relative flex flex-col gap-3 empty:hidden">
            {renderPanels(offer)}
          </div>
        </section>
      );
    }

    return (
      <article
        key={match.id}
        className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-6 shadow-card"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col items-start gap-2.5">
            <span className="rounded-full bg-accent-soft px-3 py-[3px] text-[13px] font-bold text-accent-dark dark:bg-accent/15 dark:text-accent">
              #{index + 1} match
            </span>
            <h3 className="m-0 text-[1.375rem] font-extrabold">
              {offer.skill.name}
            </h3>
          </div>
          <ScoreRing pct={pct} />
        </div>
        <p className="m-0 text-base leading-relaxed">{offer.description}</p>
        <div className="mt-auto border-t border-line pt-3.5">{person}</div>
        {buttons}
        {renderPanels(offer)}
      </article>
    );
  };

  return (
    <>
      <h1 className="m-0 flex items-center gap-3 text-4xl font-extrabold tracking-tight">
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-accent-soft text-accent dark:bg-accent/15">
          <Sparkles size={26} aria-hidden="true" />
        </span>
        AI matches
      </h1>
      <p className={`${muted} mb-0 mt-3 text-[17px]`}>
        Ranked by similarity between your learning needs and other students’
        offers.
      </p>
      <AIStatusNotice matching />
      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice("")} />
      {loading && <SkeletonGrid count={3} className="mt-4 mb-8" />}
      {!loading && !error && matches.length === 0 && (
        <p className={muted}>
          No matches yet. Post a need, then reload this page.
        </p>
      )}

      {matches.length > 0 && (
        <div className="mt-6 flex flex-col gap-5">
          {renderMatch(matches[0], 0)}
          {matches.length > 1 && (
            <>
              <h2 className="m-0 mt-5 text-[1.375rem] font-bold">
                More matches
              </h2>
              <div className="grid items-stretch gap-5 md:grid-cols-2">
                {matches.slice(1).map((match, i) => renderMatch(match, i + 1))}
              </div>
            </>
          )}
        </div>
      )}

      <p className={`${muted} mb-8 mt-6 text-[15px]`}>
        The similarity score compares listing text. It is not a probability that
        a swap will succeed.
      </p>

      <ConfirmActionDialog
        open={Boolean(pendingRequestId)}
        title="Send this swap request?"
        description="Your selected offer and message will be sent to the other member. They can accept or decline from Swap requests."
        confirmText="Send request"
        inlineError={pendingRequestId ? requestErrors[pendingRequestId]?.message : ""}
        confirmDisabled={Boolean(sendingId)}
        cancelDisabled={Boolean(sendingId)}
        onCancel={() => {
          if (pendingRequestId) {
            setRequestErrors((current) => ({ ...current, [pendingRequestId]: null }));
          }
          setPendingRequestId(null);
        }}
        onConfirm={performSendRequest}
      />
    </>
  );
}
