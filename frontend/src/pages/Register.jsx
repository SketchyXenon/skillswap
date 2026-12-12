import { useEffect, useRef, useState } from "react";
import { CircleHelp, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../App.jsx";
import { api } from "../api.js";
import { card, Error, muted } from "../components/ui.jsx";

const registerField =
  "flex flex-col gap-[7px] text-[0.9rem] font-semibold text-ink";

const registerControl =
  "w-full min-w-0 rounded-[9px] border-auth-input px-3.5 py-[11px] text-[0.95rem] placeholder:text-muted/75 focus:border-auth-focus focus:shadow-[0_0_0_3px_rgba(37,99,235,0.13)]";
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

function RegistrationField({ id, label, hint, className = "", children }) {
  const [hintOpen, setHintOpen] = useState(false);
  const hintContainer = useRef(null);

  useEffect(() => {
    if (!hintOpen) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setHintOpen(false);
    };
    const closeOnOutsideClick = (event) => {
      if (!hintContainer.current?.contains(event.target)) setHintOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [hintOpen]);

  return (
    <div className={`${registerField} ${className}`}>
      <div
        ref={hintContainer}
        className="relative flex min-h-7 items-center gap-1"
        onPointerEnter={(event) => {
          if (hint && event.pointerType === "mouse") setHintOpen(true);
        }}
        onPointerLeave={(event) => {
          if (hint && event.pointerType === "mouse" && !hintContainer.current?.contains(document.activeElement)) {
            setHintOpen(false);
          }
        }}
        onBlurCapture={(event) => {
          if (hint && !hintContainer.current?.contains(event.relatedTarget)) setHintOpen(false);
        }}
      >
        <label htmlFor={id}>{label}</label>
        {hint && (
          <>
            <button
              type="button"
              aria-label={`Help for ${label}`}
              aria-describedby={`${id}-hint`}
              aria-controls={`${id}-hint`}
              aria-expanded={hintOpen}
              onFocus={() => setHintOpen(true)}
              onClick={() => setHintOpen(true)}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-none border-0 bg-transparent p-0 text-muted hover:bg-transparent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CircleHelp size={17} aria-hidden="true" />
            </button>
            <span
              id={`${id}-hint`}
              role="tooltip"
              className={`absolute left-0 right-0 top-full z-40 mt-1 rounded-lg border border-line bg-card p-3 text-left text-xs font-normal leading-relaxed text-ink shadow-modal transition-opacity duration-150 ${hintOpen ? "visible opacity-100" : "invisible opacity-0"}`}
            >
              {hint}
            </span>
          </>
        )}
      </div>
      {children}
    </div>
  );
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [programs, setPrograms] = useState([]);
  const [programsLoading, setProgramsLoading] = useState(true);

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    password_confirm: "",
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

    if (form.password !== form.password_confirm) {
      setError(new Error("Passwords do not match."));
      setBusy(false);
      return;
    }

    try {
      await register({
        ...form,
        year_level: form.year_level ? Number(form.year_level) : null,
      });
      setSuccess("Your account was created successfully. Redirecting to log in…");
      window.setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registrationSuccess: true, username: form.username },
        });
      }, 900);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center bg-brand-deep px-[clamp(0.75rem,4vw,1.25rem)] pt-16 pb-[clamp(1.5rem,5vh,2.5rem)] sm:py-[clamp(1.5rem,5vh,2.5rem)]">
      <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="mb-4 h-9 w-auto sm:mb-5 sm:h-10" />
      <h1 className="mb-5 text-center text-[clamp(1.6rem,4vw,2.2rem)] leading-tight text-white sm:mb-6">
        Create your account
      </h1>
      <p className="mb-5 mt-0 max-w-[34rem] text-center text-sm leading-relaxed text-white/80 sm:mb-6">
        Build your student profile to find peers and exchange practical skills.
      </p>
      <form
        onSubmit={submit}
        className={`${card} grid w-full max-w-[560px] grid-cols-1 gap-x-5 gap-y-4 rounded-2xl p-[clamp(1rem,4vw,2.5rem)] shadow-register md:grid-cols-2`}
      >
        {success && (
          <p className="mb-0 rounded-lg border border-success-ink/20 bg-success px-4 py-3 text-sm font-medium text-success-ink md:col-span-2" role="status">
            {success}
          </p>
        )}
        <Error error={error} className="md:col-span-2" />

        <RegistrationField id="register-username" label="Username">
          <input
            id="register-username"
            className={registerControl}
            value={form.username}
            autoComplete="username"
            minLength={3}
            maxLength={150}
            placeholder="Choose a username"
            required
            onChange={set("username")}
          />
        </RegistrationField>

        <RegistrationField id="register-email" label="Email">
          <input
            id="register-email"
            className={registerControl}
            type="email"
            value={form.email}
            autoComplete="email"
            placeholder="you@example.com"
            required
            onChange={set("email")}
          />
        </RegistrationField>

        <RegistrationField id="register-password" label="Password" hint="Common passwords and passwords made only of numbers aren’t accepted.">
          <div className="relative">
            <input
              id="register-password"
              className={`${registerControl} pr-12`}
              type={showPassword ? "text" : "password"}
              value={form.password}
              autoComplete="new-password"
              minLength={8}
              placeholder="At least 8 characters"
              required
              onChange={set("password")}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border-0 bg-transparent p-2 text-muted transition-colors hover:bg-transparent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent"
            >
              {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
          </div>
        </RegistrationField>

        <RegistrationField id="register-password-confirm" label="Confirm password" hint="Enter the same password again to make sure there are no typing mistakes.">
          <input
            id="register-password-confirm"
            className={registerControl}
            type="password"
            value={form.password_confirm}
            autoComplete="new-password"
            minLength={8}
            placeholder="Re-enter your password"
            required
            onChange={set("password_confirm")}
          />
        </RegistrationField>

        <RegistrationField id="register-student-id" label="Student ID" hint="Enter your 7-digit CTU student ID. It must start with 32.">
          <input
            id="register-student-id"
            className={registerControl}
            value={form.student_id}
            inputMode="numeric"
            autoComplete="off"
            pattern="32[0-9]{5}"
            maxLength={7}
            placeholder="e.g. 3240000"
            required
            onChange={set("student_id")}
          />
        </RegistrationField>

        <RegistrationField id="register-program" label="Program">
          <select
            id="register-program"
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
        </RegistrationField>

        <RegistrationField id="register-year-level" label="Year level (optional, 1–4)">
          <input
            id="register-year-level"
            className={registerControl}
            type="number"
            min="1"
            max="4"
            placeholder="e.g. 2"
            value={form.year_level}
            onChange={set("year_level")}
          />
        </RegistrationField>

        <RegistrationField id="register-bio" label="Short bio (optional, 500 characters max)" className="md:col-span-2">
          <textarea
            id="register-bio"
            className={registerControl}
            value={form.bio}
            rows={2}
            maxLength={500}
            placeholder="What would you like to share or learn?"
            onChange={set("bio")}
          />
        </RegistrationField>

        <button type="submit" className={`${registerBtn} md:col-span-2`} disabled={busy}>
          {busy ? "Creating..." : "Register"}
        </button>
        <p className={`${registerMuted} md:col-span-2`}>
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
