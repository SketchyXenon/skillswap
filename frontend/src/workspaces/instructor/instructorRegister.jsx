import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api.js";
import { cardBox, muted } from "../../components/ui.jsx";

const INSTRUCTOR_ID = /^32\d{5}$/; // adjust if instructor IDs follow a different rule

const inputClass =
  "mt-1 block w-full rounded-md border border-line bg-transparent px-3 py-2 " +
  "focus:border-accent focus:outline-none";

const EMPTY = {
  username: "",
  email: "",
  instructor_id: "",
  password: "",
  confirm: "",
};

// Pull { field: "message" } out of a DRF 400 response.
// ADJUST HERE if your api.js exposes the response body under another name.
function readErrors(err) {
  const data = err?.data ?? err?.body ?? err?.details ?? null;
  if (!data || typeof data !== "object") {
    return { _form: err?.message || "Could not create the account. Try again." };
  }
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    out[key === "non_field_errors" || key === "detail" ? "_form" : key] =
      Array.isArray(value) ? value[0] : String(value);
  }
  return out;
}

function Field({ label, name, error, children }) {
  return (
    <label className="block text-sm font-medium" htmlFor={name}>
      {label}
      {children}
      {error && (
        <span role="alert" className="mt-1 block text-sm text-red-600">
          {error}
        </span>
      )}
    </label>
  );
}

export default function InstructorRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (name) => (event) =>
    setForm((prev) => ({ ...prev, [name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    const next = {};
    if (!INSTRUCTOR_ID.test(form.instructor_id)) {
      next.instructor_id = "Use 7 digits starting with 32, for example 3200010.";
    }
    if (form.password !== form.confirm) next.confirm = "Passwords do not match.";
    if (Object.keys(next).length) { setErrors(next); return; }

    setErrors({});
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      // ADJUST HERE if your api helper takes the request differently.
      await api("/instructor/register/", {
        method: "POST",
        body: payload,
      });
      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      setErrors(readErrors(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-md">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-accent">Instructor</p>
      <h1 className="mt-1">Create an instructor account</h1>
      <p className={muted}>Register to support students and share resources.</p>

      <form onSubmit={onSubmit} className={`${cardBox} mt-6 space-y-4`} noValidate>
        {errors._form && (
          <p role="alert" className="m-0 text-sm text-red-600">{errors._form}</p>
        )}

        <Field label="Username" name="username" error={errors.username}>
          <input id="username" className={inputClass} value={form.username}
            onChange={set("username")} autoComplete="username" required />
        </Field>

        <Field label="Email" name="email" error={errors.email}>
          <input id="email" type="email" className={inputClass} value={form.email}
            onChange={set("email")} autoComplete="email" required />
        </Field>

        <Field label="Instructor ID" name="instructor_id" error={errors.instructor_id}>
          <input id="instructor_id" inputMode="numeric" maxLength={7} className={inputClass}
            value={form.instructor_id} onChange={set("instructor_id")} placeholder="3200010" required />
        </Field>

        <Field label="Password" name="password" error={errors.password}>
          <input id="password" type="password" className={inputClass} value={form.password}
            onChange={set("password")} autoComplete="new-password" required />
        </Field>

        <Field label="Confirm password" name="confirm" error={errors.confirm}>
          <input id="confirm" type="password" className={inputClass} value={form.confirm}
            onChange={set("confirm")} autoComplete="new-password" required />
        </Field>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md border border-accent px-4 py-2 font-medium text-accent transition-colors hover:bg-accent hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Creating account…" : "Create account"}
        </button>

        <p className={`${muted} m-0 text-sm`}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </section>
  );
}
