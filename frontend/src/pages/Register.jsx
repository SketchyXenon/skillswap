
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../App.jsx";
import { api } from "../api.js";
import { Error, Field } from "../components/ui.jsx";
import { card, muted } from "../components/ui.jsx";


const registerField =
  "flex flex-col gap-[7px] text-[0.9rem] font-semibold text-ink";

const registerControl =
  "w-full rounded-[9px] border-auth-input px-3.5 py-[11px] text-[0.95rem] focus:border-auth-focus focus:shadow-[0_0_0_3px_rgba(37,99,235,0.13)]";

const registerBtn =
  "mt-[5px] w-full cursor-pointer rounded-[9px] bg-brand px-3 py-3 text-base font-semibold text-white transition-[opacity,transform] duration-200 hover:-translate-y-px hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed";

const registerMuted = `${muted} mt-[5px] mb-0 text-center text-[0.9rem] text-[#647089]`;

const FALLBACK_PROGRAMS = [
  { id: 1, code: "BSIT", name: "Information Technology" },
  { id: 2, code: "BSMX", name: "Mecatronics" },
  { id: 3, code: "BIT-COMPUTER", name: "Computer" },
  { id: 4, code: "BIT-ELECTRONICS", name: "Electronics" },
  { id: 5, code: "BIT-ELECTRICAL", name: "Electrical" },
  { id: 6, code: "BIT-DRAFTING", name: "Drafting" },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [programs, setPrograms] = useState([]);
  const [programsLoading, setProgramsLoading] = useState(true);

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    student_id: "",
    program: "",
    year_level: "",
    bio: "",
  });

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    api("/programs/")
      .then((data) => {
        const list = Array.isArray(data) ? data : (data.results ?? []);
        setPrograms(list.length > 0 ? list : FALLBACK_PROGRAMS);
      })
      .catch((err) => {
        console.error("Failed to load programs:", err);
        setPrograms(FALLBACK_PROGRAMS);
      })
      .finally(() => setProgramsLoading(false));
  }, []);

  const set = (key) => (event) =>
    setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess("");

    try {
      await register({
        ...form,
        year_level: form.year_level ? Number(form.year_level) : null,
      });

      setSuccess(
        "Account created successfully! Please log in to continue."
      );

      setTimeout(() => {
        navigate("/login", {
          state: {
            message: "Account created successfully! Please log in to continue.",
            email: form.email,
          },
        });
      }, 1500);

    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-brand-deep px-5 py-10 max-sm:px-4 max-sm:py-6">
      <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="mb-5 h-10 w-auto" />
      <h1 className="mb-6 text-center text-[clamp(1.7rem,4vw,2.2rem)] text-white max-sm:text-[1.6rem]">
        Create your account
      </h1>

      <form
        onSubmit={submit}
        className={`${card} flex w-full max-w-[560px] flex-col gap-4 rounded-2xl p-[clamp(1.5rem,4vw,2.5rem)] shadow-register max-sm:p-5`}
      >
        <Error error={error} />

        {success && (
          <div className="rounded-lg border border-success bg-success px-4 py-3 text-sm font-medium text-success-ink">
            {success}
          </div>
        )}

        <Field className={registerField} label="Username">
          <input
            className={registerControl}
            value={form.username}
            required
            onChange={set("username")}
          />
        </Field>

        <Field className={registerField} label="Email">
          <input
            className={registerControl}
            type="email"
            value={form.email}
            required
            onChange={set("email")}
          />
        </Field>

       <Field className={registerField} label="Password (8+ characters)">
          <input
            className={registerControl}
            type="password"
            value={form.password}
            minLength={8}
            required
            onChange={set("password")}
          />
        </Field>

        <Field className={registerField} label="Confirm Password">
          <input
            className={registerControl}
            type="password"
            value={form.confirmPassword}
            minLength={8}
            required
            onChange={set("confirmPassword")}
          />

          {form.confirmPassword && form.password !== form.confirmPassword && (
            <small style={{ color: '#dc2626' }}>
              Passwords do not match.
            </small>
          )}

          {form.confirmPassword && form.password === form.confirmPassword && (
            <small style={{ color: '#16a34a' }}>
              Passwords match!
            </small>
          )}
        </Field>

        <Field className={registerField} label="Student ID">
          <input
            className={registerControl}
            value={form.student_id}
            required
            onChange={set("student_id")}
          />
        </Field>

        <Field className={registerField} label="Program">
          <select
            className={registerControl}
            value={form.program}
            required
            disabled={programsLoading}
            onChange={set("program")}
          >
            <option value="">
              {programsLoading ? "Loading programs..." : "Choose a program"}
            </option>

            {programs.map((p) => (
              <option key={p.code} value={p.code}>
                {p.code} - {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field className={registerField} label="Year level (optional)">
          <input
            className={registerControl}
            type="number"
            min="1"
            max="6"
            value={form.year_level}
            onChange={set("year_level")}
          />
        </Field>

        <Field className={registerField} label="Short bio (optional)">
          <textarea
            className={registerControl}
            value={form.bio}
            rows={2}
            onChange={set("bio")}
          />
        </Field>

        <button
          type="submit"
          className={registerBtn}
          disabled={busy || !!success}
        >
          {busy ? "Creating..." : success ? "Account Created!" : "Register"}
        </button>

        <p className={registerMuted}>
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </form>
      <nav aria-label="Legal" className="mt-4 flex gap-5 text-sm text-white/75">
        <Link to="/terms" className="text-white/80 hover:text-white">Terms</Link>
        <Link to="/privacy" className="text-white/80 hover:text-white">Privacy</Link>
      </nav>
    </main>
  );
}
