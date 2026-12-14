import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api.js";
import { useAuth } from "../../App.jsx";
import {
  Card,
  ConfirmActionDialog,
  Toast,
  Error,
  Field,
  btnDanger,
  btnPrimary,
  btnSecondary,
  controlLg,
  muted,
} from "../../components/ui.jsx";

const SECTIONS = [
  ["users", "Accounts"],
  ["programs", "Programs"],
  ["skills", "Skills"],
  ["offers", "Offers"],
  ["needs", "Learning needs"],
  ["reviews", "Reviews"],
  ["swap-requests", "Swap requests"],
  ["sessions", "Sessions"],
  ["achievements", "Achievements"],
];
const OVERVIEW = "overview";
const ROLE_OPTIONS = ["STUDENT", "INSTRUCTOR", "ADMIN"];

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function recordLabel(section) {
  return (
    SECTIONS.find(([key]) => key === section)?.[1]?.replace(/s$/, "") ||
    "Record"
  );
}

function editFields(section, record, programs) {
  if (section === "users")
    return {
      username: record.username,
      email: record.email,
      first_name: record.first_name ?? "",
      last_name: record.last_name ?? "",
      program_id: String(record.program?.id ?? ""),
      year_level: record.year_level ?? "",
      role: record.role,
      is_active: record.is_active,
    };
  if (section === "offers")
    return {
      description: record.description ?? "",
      level: record.level,
      availability: record.availability ?? "",
      is_active: record.is_active,
    };
  if (section === "needs")
    return {
      user_id: String(record.user_id),
      skill_id: String(record.skill_id),
      description: record.description ?? "",
    };
  if (section === "reviews")
    return { rating: String(record.rating), comment: record.comment ?? "" };
  if (section === "swap-requests")
    return { message: record.message ?? "", status: record.status };
  if (section === "sessions")
    return {
      scheduled_at: toLocalDateTime(record.scheduled_at),
      duration_mins: String(record.duration_mins),
      location: record.location ?? "",
      status: record.status,
    };
  if (section === "programs")
    return {
      code: record.code,
      name: record.name,
      is_active: record.is_active,
    };
  if (section === "skills")
    return {
      name: record.name,
      category: record.category ?? "",
      program_id: String(record.program?.id ?? ""),
    };
  if (section === "achievements")
    return {
      code: record.code,
      name: record.name,
      description: record.description,
      criteria: record.criteria,
      threshold: String(record.threshold),
    };
  return {};
}

function display(record, key) {
  if (key === "id") return `#${record.id}`;
  if (key === "status")
    return (
      record.status ||
      record.swap_status ||
      (record.is_active ? "Active" : "Inactive")
    );
  if (key === "user") return record.user || record.username;
  if (key === "skill") return record.skill?.name || record.skill;
  if (key === "program") return record.program?.code || record.program;
  if (key === "scheduled_at" || key === "created_at")
    return record[key] ? new Date(record[key]).toLocaleString() : "-";
  if (key === "is_active") return record.is_active ? "Active" : "Inactive";
  if (key === "requester") return `${record.requester} / ${record.receiver}`;
  if (key === "offered_skill")
    return `${record.offered_skill} to ${record.requested_skill}`;
  if (key === "name") return record.name || record.code;
  if (key === "identity") return record.student_id || record.staff_id || "-";
  return record[key] ?? "-";
}

const TABLE_FIELDS = {
  users: [
    ["username", "Account"],
    ["identity", "Identity"],
    ["email", "Email"],
    ["role", "Role"],
    ["program", "Program"],
    ["is_active", "Status"],
  ],
  programs: [
    ["code", "Code"],
    ["name", "Program"],
    ["is_active", "Status"],
  ],
  skills: [
    ["name", "Skill"],
    ["category", "Category"],
    ["program", "Program"],
  ],
  offers: [
    ["user", "Owner"],
    ["skill", "Skill"],
    ["level", "Level"],
    ["is_active", "Status"],
  ],
  needs: [
    ["user", "Owner"],
    ["skill", "Skill"],
    ["description", "Learning goal"],
  ],
  reviews: [
    ["reviewer", "Reviewer"],
    ["reviewee", "Reviewee"],
    ["rating", "Rating"],
    ["comment", "Comment"],
  ],
  "swap-requests": [
    ["requester", "Participants"],
    ["offered_skill", "Skills"],
    ["status", "Status"],
    ["created_at", "Created"],
  ],
  sessions: [
    ["requester", "Participants"],
    ["direction", "Direction"],
    ["scheduled_at", "Scheduled"],
    ["status", "Status"],
  ],
  achievements: [
    ["code", "Code"],
    ["name", "Achievement"],
    ["criteria", "Criteria"],
    ["threshold", "Threshold"],
  ],
};

function AdminRecordPicker({
  resource,
  label,
  selectedLabel,
  onSelect,
  onPendingChange,
}) {
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState([]);
  const [loadingChoices, setLoadingChoices] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const onPendingChangeRef = useRef(onPendingChange);
  const searchSequence = useRef(0);
  onPendingChangeRef.current = onPendingChange;

  useEffect(() => {
    let active = true;
    const sequence = ++searchSequence.current;
    const term = query.trim();
    onPendingChangeRef.current(Boolean(term));
    setLookupError("");
    if (term.length < 2) {
      setChoices([]);
      setLoadingChoices(false);
      return undefined;
    }
    const timer = window.setTimeout(async () => {
      setChoices([]);
      setLoadingChoices(true);
      try {
        const params = new URLSearchParams({ search: term, page: "1" });
        const result = await api(`/admin/${resource}/?${params}`, { raw: true });
        const results = result.results ?? [];
        if (!active || sequence !== searchSequence.current) return;
        setChoices(resource === "users"
          ? results.filter((record) => record.role !== "ADMIN")
          : results);
      } catch (error) {
        if (!active || sequence !== searchSequence.current) return;
        setLookupError(error.message || "Unable to search records right now.");
        setChoices([]);
      } finally {
        if (active && sequence === searchSequence.current) setLoadingChoices(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, resource]);

  const choiceLabel = (choice) => {
    if (resource === "users") {
      const name = [choice.first_name, choice.last_name].filter(Boolean).join(" ");
      return name ? `${name} (@${choice.username})` : choice.username;
    }
    return choice.category
      ? `${choice.name} · ${choice.category}`
      : choice.name;
  };

  return (
    <Field label={label}>
      <span className={`${controlLg} flex min-h-10 items-center bg-canvas`}>
        {selectedLabel || "No selection"}
      </span>
      <input
        className={controlLg}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={resource === "users" ? "Search by name or username" : "Search by skill name"}
        autoComplete="off"
        aria-label={`Search ${resource === "users" ? "student accounts" : "skills"}`}
      />
      <span className={`${muted} text-xs`}>Type at least 2 characters, then choose a result.</span>
      {loadingChoices && <span className={`${muted} text-sm`}>Searching…</span>}
      {lookupError && <span className="text-sm text-error-ink" role="alert">{lookupError}</span>}
      {!loadingChoices && query.trim().length >= 2 && !lookupError && choices.length === 0 && (
        <span className={`${muted} text-sm`}>No matching records found.</span>
      )}
      {choices.length > 0 && (
        <ul className="m-0 max-h-48 list-none overflow-y-auto rounded-lg border border-line bg-card p-1" role="listbox" aria-label={`${label} search results`}>
          {choices.map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                role="option"
                aria-selected="false"
                className="w-full rounded-md border-0 bg-transparent px-3 py-2 text-left text-sm text-ink hover:bg-accent-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                onClick={() => {
                  onSelect(String(choice.id));
                  setQuery("");
                  setChoices([]);
                  onPendingChangeRef.current(false);
                }}
              >
                {choiceLabel(choice)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}

export default function AdminWorkspace() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const section = requestedSection === OVERVIEW || !requestedSection
    ? OVERVIEW
    : SECTIONS.some(([key]) => key === requestedSection)
      ? requestedSection
      : OVERVIEW;
  const isOverview = section === OVERVIEW;
  const [records, setRecords] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ordering, setOrdering] = useState("-id");
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteStage, setDeleteStage] = useState(0);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [pendingAction, setPendingAction] = useState(null);
  const [form, setForm] = useState({});
  const [pendingLookup, setPendingLookup] = useState({});
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Saving administrator changes");
  const [success, setSuccess] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [overviewCounts, setOverviewCounts] = useState(null);
  const requestSequence = useRef(0);
  const originalEditForm = editTarget
    ? editFields(section, editTarget, programs)
    : null;
  const changedEditKeys = originalEditForm
    ? Object.keys(form).filter((key) => form[key] !== originalEditForm[key])
    : [];
  const hasEditChanges = changedEditKeys.length > 0;
  const changedEditLabels = changedEditKeys
    .map((key) => key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()))
    .join(", ");

  useEffect(() => {
    setPage(1);
    setStatusFilter("");
    setEditTarget(null);
    setCreateOpen(false);
    setDeleteTarget(null);
    setSelectedIds([]);
    setPendingAction(null);
  }, [section]);

  const load = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError(null);
    if (isOverview) {
      try {
        const results = await Promise.all(
          SECTIONS.map(([key]) => api(`/admin/${key}/?page=1`, { raw: true })),
        );
        if (sequence !== requestSequence.current) return;
        setOverviewCounts(Object.fromEntries(SECTIONS.map(([key], index) => [
          key,
          results[index]?.count ?? results[index]?.length ?? 0,
        ])));
      } catch (requestError) {
        if (sequence !== requestSequence.current) return;
        setError(requestError);
      } finally {
        if (sequence === requestSequence.current) setLoading(false);
      }
      return;
    }
    const params = new URLSearchParams({ page: String(page), ordering });
    if (search) params.set("search", search);
    if (statusFilter)
      params.set(
        ["users", "programs", "offers"].includes(section)
          ? "is_active"
          : "status",
        statusFilter,
      );
    try {
      const result = await api(`/admin/${section}/?${params}`, { raw: true });
      if (sequence !== requestSequence.current) return;
      const rows = Array.isArray(result) ? result : (result.results ?? []);
      setRecords(rows);
      setSelectedIds([]);
      setTotalCount(result.count ?? rows.length);
      setHasNext(Boolean(result.next));
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setError(requestError);
      setRecords([]);
      setHasNext(false);
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [page, ordering, search, statusFilter, section, isOverview]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api("/admin/programs/?page=1")
      .then((rows) => setPrograms(Array.isArray(rows) ? rows : []))
      .catch(() => {});
  }, []);

  const startEdit = (record) => {
    setError(null);
    setForm(editFields(section, record, programs));
    setPendingLookup({});
    setEditTarget(record);
    setCreateOpen(false);
  };

  const startCreate = () => {
    const emptyRecord =
      section === "programs"
        ? { code: "", name: "", is_active: true }
        : section === "skills"
          ? {
              name: "",
              category: "",
              program_id: String(programs[0]?.id ?? ""),
            }
          : {
              code: "",
              name: "",
              description: "",
              criteria: "SESSIONS_COMPLETED",
              threshold: "1",
            };
    setForm(emptyRecord);
    setEditTarget(null);
    setCreateOpen(true);
  };

  const saveRecord = async (event) => {
    event.preventDefault();
    if ((!editTarget && !createOpen) || busy) return;
    if (Object.values(pendingLookup).some(Boolean)) return;
    if (editTarget && !hasEditChanges) return;
    setBusy(true);
    setError(null);
    try {
      const body = { ...form };
      if ("program_id" in body) body.program_id = Number(body.program_id);
      if ("user_id" in body) body.user_id = Number(body.user_id);
      if ("skill_id" in body) body.skill_id = Number(body.skill_id);
      if (body.year_level === "") body.year_level = null;
      else if ("year_level" in body) body.year_level = Number(body.year_level);
      if ("rating" in body) body.rating = Number(body.rating);
      if ("duration_mins" in body)
        body.duration_mins = Number(body.duration_mins);
      if ("threshold" in body) body.threshold = Number(body.threshold);
      const target = editTarget;
      const statusChangeDescription = target && body.status !== target.status
        ? section === "swap-requests" && body.status === "ACCEPTED"
          ? " Accepting this request creates its two scheduled sessions."
          : section === "swap-requests" && body.status === "CANCELLED"
            ? " Cancelling this request also cancels its scheduled sessions."
            : section === "sessions" && body.status === "DONE"
              ? " Completing this session updates both participants’ streaks and achievements."
              : section === "sessions" && body.status === "CANCELLED"
                ? " This session can be cancelled only before either session in the swap is completed."
                : " The server will validate this workflow transition and apply its related updates."
        : "";
      setPendingAction({
        title: `${target ? "Save" : "Create"} this ${recordLabel(section).toLowerCase()}?`,
        description: target
          ? `You changed: ${changedEditLabels}. The server will validate the record again before saving.${statusChangeDescription}`
          : "Confirm creating this catalog record. The server will validate the submitted fields.",
        confirmText: target ? "Save changes" : "Create record",
        run: () => commitRecord(target, body),
      });
      setBusy(false);
    } catch (requestError) {
      setError(requestError);
      setBusy(false);
    }
  };

  const commitRecord = async (target, body) => {
    setBusyLabel(target ? "Saving changes" : "Creating record");
    setBusy(true);
    setError(null);
    try {
      const targetUrl = target
        ? `/admin/${section}/${target.id}/`
        : `/admin/${section}/`;
      await api(targetUrl, {
        method: target ? "PATCH" : "POST",
        body,
        confirmed: true,
      });
      setPendingAction(null);
      setEditTarget(null);
      setCreateOpen(false);
      setSuccess(
        `${recordLabel(section)} ${target ? "updated" : "added"} successfully.`,
      );
      await load();
    } catch (requestError) {
      if (target) {
        setPendingAction((current) =>
          current ? { ...current, inlineError: requestError.message } : current,
        );
      } else {
        setError(requestError);
        setPendingAction(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const requestDelete = (record) => {
    setDeleteTarget(record);
    setDeletePhrase("");
    setDeleteStage(1);
  };

  const performDelete = async () => {
    if (!deleteTarget || deletePhrase !== "DELETE" || busy) return;
    setBusyLabel("Deleting record");
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/${section}/${deleteTarget.id}/`, {
        method: "DELETE",
        body: { confirm_delete_id: String(deleteTarget.id) },
        confirmed: true,
      });
      setDeleteTarget(null);
      setDeleteStage(0);
      setSuccess(`${recordLabel(section)} deleted successfully.`);
      if (records.length === 1 && page > 1) setPage((current) => current - 1);
      else await load();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const bulkSetActive = async (isActive) => {
    if (!selectedIds.length || busy) return;
    setBusyLabel(isActive ? "Activating selected records" : "Deactivating selected records");
    setBusy(true);
    setError(null);
    try {
      const result = await api(`/admin/${section}/bulk/`, {
        method: "POST",
        body: {
          ids: selectedIds,
          operation: "set_active",
          is_active: isActive,
        },
        confirmed: true,
      });
      setSelectedIds([]);
      setSuccess(
        `${result.updated} ${recordLabel(section).toLowerCase()} record${result.updated === 1 ? "" : "s"} ${isActive ? "activated" : "deactivated"}.`,
      );
      await load();
    } catch (requestError) {
      setError(requestError);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const currentLabel = SECTIONS.find(([key]) => key === section)?.[1];
  const canCreate = ["programs", "skills", "achievements"].includes(section);
  const canBatchStatus = ["users", "programs", "offers"].includes(section);
  const hasStatusFilter = [
    "users",
    "programs",
    "offers",
    "swap-requests",
    "sessions",
  ].includes(section);
  const searchGrid = hasStatusFilter
    ? "sm:grid-cols-[minmax(12rem,1fr)_minmax(9rem,14rem)_minmax(8rem,12rem)_auto]"
    : "sm:grid-cols-[minmax(12rem,1fr)_minmax(8rem,12rem)_auto]";
  const deleteImpact =
    section === "swap-requests"
      ? "Deleting this request also removes its sessions and any reviews attached to them."
      : section === "sessions"
        ? "Deleting this session also removes its attached review."
        : "This action permanently removes this record and may be blocked when linked history depends on it.";
  const field = (label, key, control, props = {}) => {
    const { as, ...inputProps } = props;
    const Control = as === "textarea" ? "textarea" : "input";
    return (
      <Field key={key} label={<>{label}{changedEditKeys.includes(key) && <span className="profile-change-mark">Changed</span>}</>}>
        <Control
          className={`${control}${changedEditKeys.includes(key) ? " profile-input--changed" : ""}`}
          {...inputProps}
          value={form[key] ?? ""}
          onChange={(event) => update(key, event.target.value)}
        />
      </Field>
    );
  };
  const select = (label, key, options, props = {}) => (
    <Field key={key} label={<>{label}{changedEditKeys.includes(key) && <span className="profile-change-mark">Changed</span>}</>}>
      <select
        className={`${controlLg}${changedEditKeys.includes(key) ? " profile-input--changed" : ""}`}
        {...props}
        value={form[key] ?? ""}
        onChange={(event) => update(key, event.target.value)}
      >
        {options}
      </select>
    </Field>
  );

  return (
    <section className="mx-auto max-w-[1200px]">
      {isOverview ? (
        <>
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-accent">Administration</p>
              <h1 className="mb-1">Welcome back, {user?.username || "admin"}</h1>
              <p className={`${muted} mb-0`}>A live overview of platform records and administrator tools.</p>
            </div>
            <button type="button" className={btnPrimary} onClick={() => navigate("/admin?section=programs")}>Open admin workspace</button>
          </header>
          {error && <Error error={error} />}
          {loading ? (
            <AdminOverviewSkeleton />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {SECTIONS.map(([key, label]) => (
                  <button key={key} type="button" onClick={() => navigate(`/admin?section=${key}`)} className="rounded-2xl border border-line bg-card p-5 text-left text-ink transition hover:border-accent hover:shadow-card focus-visible:outline-2 focus-visible:outline-accent">
                    <span className={`block text-sm font-semibold ${muted}`}>{label}</span>
                    <span className="mt-2 block text-3xl font-extrabold">{overviewCounts?.[key] ?? 0}</span>
                    <span className="mt-3 block text-sm font-semibold text-accent">Manage {label.toLowerCase()}</span>
                  </button>
                ))}
              </div>
              <div className="mt-7 rounded-2xl border border-line bg-canvas p-5">
                <h2 className="mb-3 mt-0 text-lg font-bold">Quick actions</h2>
                <div className="flex flex-wrap gap-3">
                  <button type="button" className={btnSecondary} onClick={() => navigate("/admin?section=users")}>Manage accounts</button>
                  <button type="button" className={btnSecondary} onClick={() => navigate("/admin?section=programs")}>Manage catalog</button>
                  <button type="button" className={btnSecondary} onClick={() => navigate("/admin?section=swap-requests")}>Review swap requests</button>
                  <button type="button" className={btnSecondary} onClick={() => navigate("/admin?section=sessions")}>Review sessions</button>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-accent">
            Administration
          </p>
          <h1 className="mb-1">{currentLabel}</h1>
          <p className={`${muted} mb-0`}>
            Manage {currentLabel?.toLowerCase()} and review platform activity.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => navigate("/admin?section=swap-requests")}
          >
            Review requests
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => navigate("/admin?section=sessions")}
          >
            View sessions
          </button>
          {canCreate && (
            <button type="button" className={btnPrimary} onClick={startCreate}>
              Create {recordLabel(section)}
            </button>
          )}
        </div>
      </div>
      {error && <Error error={error} />}
      {busy && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink" role="status" aria-live="polite" aria-busy="true">
          <span aria-hidden="true" className="size-4 shrink-0 animate-pulse motion-reduce:animate-none rounded-full bg-accent/70 ring-4 ring-accent/15" />
          <span>{busyLabel}...</span>
          <span aria-hidden="true" className="ml-auto w-24"><SkeletonBlock className="h-2 w-full" /></span>
        </div>
      )}
      <Card
        title={`${currentLabel} records`}
        titleClass="mb-4 mt-0 text-lg font-semibold"
      >
        <form
          className={`mb-4 grid gap-3 rounded-xl border border-line bg-canvas p-3 ${searchGrid} sm:items-end`}
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <Field label="Search records">
            <input
              className={controlLg}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search this section"
            />
          </Field>
          {hasStatusFilter && (
            <Field label="Status">
              <select
                className={controlLg}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {(["users", "programs", "offers"].includes(section)
                  ? [
                      ["true", "Active"],
                      ["false", "Inactive"],
                    ]
                  : section === "sessions"
                    ? [
                        ["SCHEDULED", "Scheduled"],
                        ["DONE", "Done"],
                        ["CANCELLED", "Cancelled"],
                      ]
                    : [
                        ["PENDING", "Pending"],
                        ["ACCEPTED", "Accepted"],
                        ["DECLINED", "Declined"],
                        ["CANCELLED", "Cancelled"],
                        ["COMPLETED", "Completed"],
                      ]
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Sort by">
            <select
              className={controlLg}
              value={ordering}
              onChange={(event) => {
                setOrdering(event.target.value);
                setPage(1);
              }}
            >
              <option value="-id">Newest</option>
              <option value="id">Oldest</option>
              {section === "users" && (
                <>
                  <option value="username">Username A-Z</option>
                  <option value="-username">Username Z-A</option>
                </>
              )}
              {section === "programs" && (
                <>
                  <option value="code">Code A-Z</option>
                  <option value="-code">Code Z-A</option>
                </>
              )}
              {section === "sessions" && (
                <>
                  <option value="scheduled_at">Schedule earliest</option>
                  <option value="-scheduled_at">Schedule latest</option>
                </>
              )}
            </select>
          </Field>
          <button className={btnPrimary} type="submit">
            Search
          </button>
        </form>
        {loading ? (
          <AdminTableSkeleton columns={TABLE_FIELDS[section].length + (canBatchStatus ? 2 : 1)} />
        ) : records.length === 0 ? (
          <p className={`${muted} mb-0 py-5 text-center`}>No records found.</p>
        ) : (
          <>
          {/* Mobile record cards keep the key fields and actions readable without a page-wide table. */}
          <ul className="m-0 grid list-none gap-3 p-0 md:hidden">
            {records.map((record) => (
              <li key={record.id} className="min-w-0 rounded-xl border border-line bg-card p-3 text-ink shadow-card">
                <div className="mb-3 flex min-w-0 items-start gap-3">
                  {canBatchStatus && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${record.username || record.name || record.id}`}
                      checked={selectedIds.includes(record.id)}
                      disabled={section === "users" && record.id === user?.id}
                      onChange={() => setSelectedIds((current) => current.includes(record.id)
                        ? current.filter((id) => id !== record.id)
                        : [...current, record.id])}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="m-0 break-words font-semibold">{display(record, TABLE_FIELDS[section][0][0]) || `${recordLabel(section)} ${record.id}`}</p>
                    <p className={`${muted} mb-0 mt-1 text-xs`}>Record #{record.id}</p>
                  </div>
                </div>
                <dl className="m-0 grid min-w-0 gap-2 border-t border-line pt-3 text-sm">
                  {TABLE_FIELDS[section].slice(1).map(([key, label]) => (
                    <div key={key} className="grid min-w-0 grid-cols-[minmax(5rem,0.7fr)_minmax(0,1.3fr)] gap-2">
                      <dt className={`${muted} min-w-0 break-words text-xs font-semibold`}>{label}</dt>
                      <dd className="m-0 min-w-0 break-words">{display(record, key) || "—"}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                  <button type="button" className={`${btnSecondary} min-h-10 flex-1`} onClick={() => startEdit(record)}>Edit</button>
                  {!(section === "users" && record.id === user?.id) && (
                    <button type="button" className={`${btnDanger} min-h-10 flex-1`} onClick={() => requestDelete(record)}>Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-line md:block">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead className="bg-canvas text-muted">
                <tr>
                  {canBatchStatus && (
                    <th className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all records on this page"
                        checked={
                          records.length > 0 &&
                          records
                            .filter(
                              (record) =>
                                !(
                                  section === "users" && record.id === user?.id
                                ),
                            )
                            .every((record) => selectedIds.includes(record.id))
                        }
                        onChange={(event) =>
                          setSelectedIds(
                            event.target.checked
                              ? records
                                  .filter(
                                    (record) =>
                                      !(
                                        section === "users" &&
                                        record.id === user?.id
                                      ),
                                  )
                                  .map((record) => record.id)
                              : [],
                          )
                        }
                      />
                    </th>
                  )}
                  {TABLE_FIELDS[section].map(([key, label]) => (
                    <th key={key} className="px-3 py-3 font-semibold">
                      {label}
                    </th>
                  ))}
                  <th className="px-3 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className="border-t border-line text-ink">
                    {canBatchStatus && (
                      <td className="px-3 py-3 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Select ${record.username || record.name || record.id}`}
                          checked={selectedIds.includes(record.id)}
                          disabled={
                            section === "users" && record.id === user?.id
                          }
                          onChange={() =>
                            setSelectedIds((current) =>
                              current.includes(record.id)
                                ? current.filter((id) => id !== record.id)
                                : [...current, record.id],
                            )
                          }
                        />
                      </td>
                    )}
                    {TABLE_FIELDS[section].map(([key]) => (
                      <td
                        key={key}
                        className="max-w-[22rem] px-3 py-3 align-top"
                      >
                        <span className="line-clamp-3">
                          {display(record, key)}
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={btnSecondary}
                          onClick={() => startEdit(record)}
                        >
                          Edit
                        </button>
                        {!(section === "users" && record.id === user?.id) && (
                          <button
                            type="button"
                            className={btnDanger}
                            onClick={() => requestDelete(record)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className={`${muted} text-sm`}>
            Page {page} - {totalCount} records total
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className={btnSecondary}
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className={btnSecondary}
              disabled={!hasNext || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </div>
        {canBatchStatus && selectedIds.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft p-3 text-ink">
            <span className="text-sm font-semibold">
              {selectedIds.length} selected
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={btnSecondary}
                disabled={busy}
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
              {selectedIds.length <= 100 && (
                <>
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={busy}
                    onClick={() =>
                      setPendingAction({
                        title: `Activate ${selectedIds.length} selected records?`,
                        description:
                          "The server updates all selected records atomically and will reject the entire batch if one record is no longer eligible.",
                        confirmText: "Activate selected",
                        tone: "primary",
                        run: () => bulkSetActive(true),
                      })
                    }
                  >
                    Activate selected
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    disabled={busy}
                    onClick={() =>
                      setPendingAction({
                        title: `Deactivate ${selectedIds.length} selected records?`,
                        description:
                          "The server updates all selected records atomically. Your own account and the last active administrator cannot be deactivated.",
                        confirmText: "Deactivate selected",
                        tone: "danger",
                        run: () => bulkSetActive(false),
                      })
                    }
                  >
                    Deactivate selected
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Card>

      {(editTarget || createOpen) && (
        <div
          className="fixed inset-0 z-[1800] flex items-center justify-center overflow-y-auto bg-[#061826]/65 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) {
              setEditTarget(null);
              setCreateOpen(false);
            }
          }}
        >
          <form
            onSubmit={saveRecord}
            className="my-auto grid w-full max-w-2xl gap-4 rounded-2xl border border-line bg-card p-5 text-ink shadow-modal sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-edit-title"
          >
            <div>
              <h2 id="admin-edit-title" className="m-0 text-xl font-bold">
                {createOpen ? "Add" : "Edit"} {recordLabel(section)}
              </h2>
              <p className={`${muted} mb-0 mt-1`}>
                {createOpen
                  ? "Create a new catalog record."
                  : "Changes are validated by the server before they are saved."}
              </p>
            </div>
            {section === "users" && (
              <>
                {field("Username", "username", controlLg, {
                  required: true,
                  minLength: 3,
                  maxLength: 150,
                  autoComplete: "off",
                })}
                {field("Email", "email", controlLg, {
                  type: "email",
                  required: true,
                  maxLength: 254,
                  autoComplete: "email",
                })}
                {field("First name", "first_name", controlLg, { maxLength: 150 })}
                {field("Last name", "last_name", controlLg, { maxLength: 150 })}
                {select(
                  "Program",
                  "program_id",
                  <>
                    <option value="">Choose a program</option>
                    {programs.map((program) => (
                      <option key={program.id} value={program.id}>
                        {program.code} - {program.name}
                      </option>
                    ))}
                  </>,
                  { required: true },
                )}
                {select(
                  "Year level",
                  "year_level",
                  <>
                    <option value="">Unset</option>
                    {[1, 2, 3, 4].map((year) => (
                      <option key={year} value={year}>
                        Year {year}
                      </option>
                    ))}
                  </>,
                )}
                {select(
                  "Role",
                  "role",
                  ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  )),
                  { disabled: editTarget.id === user?.id },
                )}
                {select(
                  "Account status",
                  "is_active",
                  <>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </>,
                  { disabled: editTarget.id === user?.id },
                )}
              </>
            )}
            {section === "programs" && (
              <>
                {field("Program code", "code", controlLg, {
                  required: true,
                  maxLength: 20,
                })}
                {field("Program name", "name", controlLg, {
                  required: true,
                  maxLength: 100,
                })}
                {select(
                  "Status",
                  "is_active",
                  <>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </>,
                )}
              </>
            )}
            {section === "skills" && (
              <>
                {field("Skill name", "name", controlLg, {
                  required: true,
                  maxLength: 100,
                })}
                {field("Category", "category", controlLg, { maxLength: 60 })}
                {select(
                  "Program",
                  "program_id",
                  <>
                    <option value="">Choose a program</option>
                    {programs.map((program) => (
                      <option key={program.id} value={program.id}>
                        {program.code} - {program.name}
                      </option>
                    ))}
                  </>,
                  { required: true },
                )}
              </>
            )}
            {section === "offers" && (
              <>
                {field("Description", "description", `${controlLg} min-h-28`, {
                  required: true,
                  maxLength: 500,
                  minLength: 10,
                  as: "textarea",
                })}
                {select(
                  "Level",
                  "level",
                  ["BEGINNER", "INTERMEDIATE", "ADVANCED"].map((level) => (
                    <option key={level}>{level}</option>
                  )),
                )}
                {field("Availability", "availability", controlLg, {
                  maxLength: 120,
                })}
                {select(
                  "Status",
                  "is_active",
                  <>
                    <option value="true">Active</option>
                    <option value="false">Hidden</option>
                  </>,
                )}
              </>
            )}
            {section === "needs" && (
              <>
                <AdminRecordPicker
                  key={`${editTarget.id}-need-student`}
                  resource="users"
                  label="Student"
                  selectedLabel={editTarget.user_name || editTarget.username || editTarget.user}
                  onSelect={(id) => update("user_id", id)}
                  onPendingChange={(pending) => setPendingLookup((state) => ({ ...state, user: pending }))}
                />
                <AdminRecordPicker
                  key={`${editTarget.id}-need-skill`}
                  resource="skills"
                  label="Skill"
                  selectedLabel={editTarget.skill?.name}
                  onSelect={(id) => update("skill_id", id)}
                  onPendingChange={(pending) => setPendingLookup((state) => ({ ...state, skill: pending }))}
                />
                <Field label={<>Learning goal{changedEditKeys.includes("description") && <span className="profile-change-mark">Changed</span>}</>}>
                  <textarea
                    className={`${controlLg} min-h-28${changedEditKeys.includes("description") ? " profile-input--changed" : ""}`}
                    maxLength={500}
                    minLength={10}
                    value={form.description ?? ""}
                    onChange={(event) =>
                      update("description", event.target.value)
                    }
                  />
                </Field>
              </>
            )}
            {section === "reviews" && (
              <>
                {select(
                  "Rating",
                  "rating",
                  [1, 2, 3, 4, 5].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} / 5
                    </option>
                  )),
                )}
                <Field label={<>Review comment{changedEditKeys.includes("comment") && <span className="profile-change-mark">Changed</span>}</>}>
                  <textarea
                    className={`${controlLg} min-h-28${changedEditKeys.includes("comment") ? " profile-input--changed" : ""}`}
                    maxLength={500}
                    value={form.comment ?? ""}
                    onChange={(event) => update("comment", event.target.value)}
                  />
                </Field>
              </>
            )}
            {section === "swap-requests" && (
              <>
                <Field label={<>Request message{changedEditKeys.includes("message") && <span className="profile-change-mark">Changed</span>}</>}>
                  <textarea
                    className={`${controlLg} min-h-28${changedEditKeys.includes("message") ? " profile-input--changed" : ""}`}
                    maxLength={300}
                    value={form.message ?? ""}
                    onChange={(event) => update("message", event.target.value)}
                  />
                </Field>
                {select("Request status", "status", [
                  ["PENDING", "Pending"],
                  ["ACCEPTED", "Accepted"],
                  ["DECLINED", "Declined"],
                  ["CANCELLED", "Cancelled"],
                  ["COMPLETED", "Completed"],
                ].map(([value, label]) => <option key={value} value={value}>{label}</option>))}
              </>
            )}
            {section === "sessions" && (
              <>
                {field("Scheduled time", "scheduled_at", controlLg, {
                  type: "datetime-local",
                  required: true,
                })}
                {field("Duration in minutes", "duration_mins", controlLg, {
                  type: "number",
                  min: 15,
                  max: 240,
                  required: true,
                })}
                {field("Location", "location", controlLg, { maxLength: 120 })}
                {select("Session status", "status", [
                  ["SCHEDULED", "Scheduled"],
                  ["DONE", "Completed"],
                  ["CANCELLED", "Cancelled"],
                ].map(([value, label]) => <option key={value} value={value}>{label}</option>))}
              </>
            )}
            {section === "achievements" && (
              <>
                {field("Code", "code", controlLg, {
                  required: true,
                  maxLength: 50,
                })}
                {field("Name", "name", controlLg, {
                  required: true,
                  maxLength: 100,
                })}
                <Field label={<>Description{changedEditKeys.includes("description") && <span className="profile-change-mark">Changed</span>}</>}>
                  <textarea
                    className={`${controlLg} min-h-24${changedEditKeys.includes("description") ? " profile-input--changed" : ""}`}
                    required
                    value={form.description ?? ""}
                    onChange={(event) =>
                      update("description", event.target.value)
                    }
                  />
                </Field>
                {select(
                  "Criteria",
                  "criteria",
                  [
                    "SESSIONS_COMPLETED",
                    "STREAK_WEEKS",
                    "FIVE_STAR_REVIEWS",
                  ].map((value) => <option key={value}>{value}</option>),
                )}
                {field("Threshold", "threshold", controlLg, {
                  type: "number",
                  min: 1,
                  required: true,
                })}
              </>
            )}
            {error && <Error error={error} />}
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                className={btnSecondary}
                disabled={busy}
                onClick={() => {
                  setEditTarget(null);
                  setCreateOpen(false);
                }}
              >
                Cancel
              </button>
              <button type="submit" className={btnPrimary} disabled={busy || Object.values(pendingLookup).some(Boolean) || (Boolean(editTarget) && !hasEditChanges)}>
                {busy
                  ? "Saving..."
                  : createOpen
                    ? "Create record"
                    : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmActionDialog
        open={deleteStage === 1 || Boolean(pendingAction)}
        title={
          pendingAction?.title ||
          `Delete this ${recordLabel(section).toLowerCase()}?`
        }
        description={
          pendingAction?.description ||
          `${deleteImpact} The next step asks you to type DELETE before the server accepts this action.`
        }
        confirmText={
          busy ? busyLabel : pendingAction?.confirmText || "Continue to final confirmation"
        }
        tone={pendingAction?.tone || "primary"}
        inlineError={pendingAction?.inlineError || ""}
        confirmDisabled={busy}
        onCancel={() => {
          setPendingAction(null);
          setDeleteStage(0);
          setDeleteTarget(null);
        }}
        onConfirm={() => {
          if (pendingAction) {
            pendingAction.run?.();
          } else setDeleteStage(2);
        }}
      />
      {deleteStage === 2 && deleteTarget && (
        <div className="feedback-overlay fixed inset-0 z-[2100] flex items-center justify-center bg-[#061826]/60 p-4 backdrop-blur-[2px] animate-modal-fade">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-delete-title"
            aria-describedby="admin-delete-description"
            className="feedback-modal w-full max-w-md rounded-2xl border border-line bg-card p-6 text-ink shadow-modal animate-modal-pop"
          >
            <h2 id="admin-delete-title" className="m-0 text-xl font-bold">
              Final delete confirmation
            </h2>
            <p id="admin-delete-description" className={`${muted} mb-4 mt-2`}>
              Type DELETE to permanently remove this record. The server also
              checks this record's ID before deleting it.
            </p>
            <Field label="Type DELETE to confirm">
              <input
                className={controlLg}
                autoComplete="off"
                value={deletePhrase}
                onChange={(event) => setDeletePhrase(event.target.value)}
              />
            </Field>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className={btnSecondary}
                disabled={busy}
                onClick={() => {
                  setDeleteStage(0);
                  setDeleteTarget(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={btnDanger}
                disabled={busy || deletePhrase !== "DELETE"}
                onClick={performDelete}
              >
                {busy ? "Deleting..." : "Delete permanently"}
              </button>
            </div>
          </section>
        </div>
      )}
      <Toast message={success} onDismiss={() => setSuccess("")} />
        </>
      )}
    </section>
  );
}

function SkeletonBlock({ className = "" }) {
  return <span aria-hidden="true" className={`block animate-pulse motion-reduce:animate-none rounded bg-line/80 ${className}`} />;
}

function AdminOverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading administrator overview" aria-busy="true">
      <span className="sr-only">Loading administrator overview</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map(([key]) => (
          <div key={key} aria-hidden="true" className="rounded-2xl border border-line bg-card p-5">
            <SkeletonBlock className="h-4 w-2/5" />
            <SkeletonBlock className="mt-3 h-9 w-1/4" />
            <SkeletonBlock className="mt-4 h-4 w-1/2" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-7 rounded-2xl border border-line bg-canvas p-5">
        <SkeletonBlock className="mb-4 h-5 w-32" />
        <div className="flex flex-wrap gap-3"><SkeletonBlock className="h-9 w-32" /><SkeletonBlock className="h-9 w-32" /><SkeletonBlock className="h-9 w-36" /></div>
      </div>
    </div>
  );
}

function AdminTableSkeleton({ columns = 5, rows = 6 }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line" role="status" aria-label="Loading administrator records" aria-busy="true">
      <span className="sr-only">Loading administrator records</span>
      <div className="grid gap-0">
        {Array.from({ length: rows + 1 }, (_, rowIndex) => (
          <div key={rowIndex} aria-hidden="true" className="grid min-h-12 items-center gap-4 border-b border-line px-3 last:border-b-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }, (_, columnIndex) => <SkeletonBlock key={columnIndex} className={`${rowIndex === 0 ? "h-4" : "h-3"} ${columnIndex === 0 ? "w-3/4" : "w-2/3"}`} />)}
          </div>
        ))}
      </div>
    </div>
  );
}
