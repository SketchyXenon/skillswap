import { useEffect, useState } from "react";
import { api } from "../api.js";
import { cardBox, Error, muted } from "./ui.jsx";

// SHARED ROLE WORKSPACE UI: used by both instructor and administrator pages.
// Keep role-specific routes, headings, and copy in each workspace entry point.
export default function WorkspacePlaceholder({ endpoint, title, description }) {
  const [status, setStatus] = useState({ loading: true, message: "" });
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api(endpoint)
      .then((data) => {
        if (active) setStatus({ loading: false, message: data.message });
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError);
          setStatus({ loading: false, message: "" });
        }
      });
    return () => { active = false; };
  }, [endpoint]);

  return (
    <section className="mx-auto max-w-3xl">
      <h1>{title}</h1>
      <p className={muted}>{description}</p>
      <Error error={error} />
      <div className={`${cardBox} mt-6`}>
        <h2 className="mt-0">Workspace setup</h2>
        {status.loading ? (
          <div className="flex items-center gap-3" role="status" aria-live="polite">
            <span className="size-5 animate-loader rounded-full border-2 border-line border-t-accent" />
            <span className={muted}>Loading workspace…</span>
          </div>
        ) : (
          <p className={muted}>{status.message || "Workspace is available."}</p>
        )}
        <p className="mb-0 text-sm text-muted">
          This module is a secure starting point. Role-specific tools can be added here.
        </p>
      </div>
    </section>
  );
}
