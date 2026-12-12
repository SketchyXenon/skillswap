import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api.js";
import { cardBox, muted } from "../../components/ui.jsx";

const STUDENT_ID = /^32\d{5}$/; // same rule as the backend: 7 digits starting with 32

const inputClass =
  "mt-1 block w-full rounded-md border border-line bg-transparent px-3 py-2 " +
  "focus:border-accent focus:outline-none";

const EMPTY = {
  username: "",
  email: "",
  password: "",
  confirm: "",
  student_id: "",
  program: "",
  invite_code: "",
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
  const [programs, setPrograms] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // The programs list is public (GET /api/programs/) and not paginated.
  useEffect(() => {
    let active = true;
    api("/programs/")
      .then((list) => { if (active) setPrograms(Array.isArray(list) ? list : []); })
      .catch(() => { if (active) setPrograms([]); });
    return () => { active = false; };
  }, []);

  const set = (name) => (event) =>
    setForm((prev) => ({ ...prev, [name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    const next = {};
    if (!STUDENT_ID.test(form.student_id)) {
      next.student_id = "Use 7 digits starting with 32, for example 3200010.";
    }
    if (form.password !== form.confirm) next.confirm = "Passwords do not match.";
    if (!form.program) next.program = "Choose a program.";
    if (Object.keys(next).length) { setErrors(next); return; }

    setErrors({});
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      // ADJUST HERE if your api helper takes the request differently.
      await api("/instructor/register/", {
        method: "POST",
        body: { ...payload, program: Number(payload.program) },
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
      <p className={muted}>You need the invite code from your administrator.</p>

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

        <Field label="School ID" name="student_id" error={errors.student_id}>
          <input id="student_id" inputMode="numeric" maxLength={7} className={inputClass}
            value={form.student_id} onChange={set("student_id")} placeholder="3200010" required />
        </Field>

        <Field label="Program" name="program" error={errors.program}>
          <select id="program" className={inputClass} value={form.program}
            onChange={set("program")} required>
            <option value="">Select a program</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `${p.code} - ${p.name}` : p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Password" name="password" error={errors.password}>
          <input id="password" type="password" className={inputClass} value={form.password}
            onChange={set("password")} autoComplete="new-password" required />
        </Field>

        <Field label="Confirm password" name="confirm" error={errors.confirm}>
          <input id="confirm" type="password" className={inputClass} value={form.confirm}
            onChange={set("confirm")} autoComplete="new-password" required />
        </Field>

        <Field label="Invite code" name="invite_code" error={errors.invite_code}>
          <input id="invite_code" className={inputClass} value={form.invite_code}
            onChange={set("invite_code")} autoComplete="off" required />
        </Field>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md border border-accent px-4 py-2 font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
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