import { useEffect, useState } from "react";
import { api } from "../../api.js";
import {
  muted,
  tagDefault,
  tagInactive,
  tagOk,
  tagWarning,
} from "../../components/ui.jsx";

// Small building blocks shared by the instructor pages.

export const fullName = (user) =>
  [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
  user?.username ||
  "Unknown";

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const STATUS_TAG = {
  PENDING: tagWarning,
  ACCEPTED: tagOk,
  DECLINED: tagInactive,
  CANCELLED: tagInactive,
  COMPLETED: tagOk,
  DONE: tagOk,
  SCHEDULED: tagDefault,
};

export function StatusTag({ status }) {
  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return <span className={`${STATUS_TAG[status] || tagDefault} mb-0!`}>{label}</span>;
}

export function Avatar({ user, className = "size-9" }) {
  const letter = fullName(user).charAt(0).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent`}
    >
      {letter}
    </span>
  );
}

// Loads a GET endpoint; setData lets a page patch its list after an action.
export function useLoad(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true }));
    api(path)
      .then((data) => active && setState({ data, loading: false, error: null }))
      .catch((error) => active && setState({ data: null, loading: false, error }));
    return () => {
      active = false;
    };
  }, [path, tick]);

  return {
    ...state,
    reload: () => setTick((value) => value + 1),
    setData: (update) =>
      setState((prev) => ({
        ...prev,
        data: typeof update === "function" ? update(prev.data) : update,
      })),
  };
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="relative mb-6 flex flex-wrap items-end justify-between gap-3 overflow-hidden rounded-2xl bg-brand-deep px-[clamp(1.25rem,4vw,2rem)] py-6 text-white shadow-card-lg">
      <div className="min-w-0">
        <h1 className="m-0 text-white">{title}</h1>
        <p className="mb-0 mt-1 text-white/75">{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

// Filter tabs that show how many items each one holds.
export function CountTabs({ tabs, value, onChange, counts }) {
  return (
    <div role="tablist" className="mb-5 flex flex-wrap gap-2">
      {tabs.map(([key, label]) => {
        const active = value === key;
        return (
          <button
            key={key || "all"}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={
              active
                ? "inline-flex items-center gap-2 rounded-full border border-accent bg-accent px-4 py-1.5 text-sm font-semibold text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                : "inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:bg-accent-soft/60 hover:text-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-accent-soft"
            }
          >
            {label}
            <span
              className={
                active
                  ? "rounded-full bg-white/25 px-1.5 text-xs"
                  : "rounded-full bg-accent-soft px-1.5 text-xs text-accent"
              }
            >
              {counts[key] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ Icon, title, children }) {
  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-2xl bg-brand-deep px-6 py-12 text-center text-white shadow-card-lg">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-white/10 text-white">
        <Icon size={22} aria-hidden="true" />
      </span>
      <h3 className="mb-1 text-white">{title}</h3>
      <p className="m-0 max-w-sm text-sm text-white/75">{children}</p>
    </div>
  );
}
