import { useEffect, useState } from "react";
import { CircleHelp, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../App.jsx";
import { api } from "../api.js";
import { authControl, btnPrimaryFull, Error, Field, muted } from "../components/ui.jsx";

const FALLBACK_PROGRAMS = [
  { code: "BSIT", name: "Information Technology" },
  { code: "BSMX", name: "Mecatronics" },
  { code: "BIT-COMPUTER", name: "Computer" },
  { code: "BIT-ELECTRONICS", name: "Electronics" },
  { code: "BIT-ELECTRICAL", name: "Electrical" },
  { code: "BIT-DRAFTING", name: "Drafting" },
  { code: "ALL PROGRAM", name: "All Programs" },
];

const initialForm = {
  username: "",
  email: "",
  password: "",
  password_confirm: "",
  student_id: "",
  program: "",
  year_level: "",
  bio: "",
};

const panelInput = `${authControl} min-h-11 text-base`;
const fieldClass = "flex flex-col gap-1.5 text-sm font-medium text-ink";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([]);
  const [programsLoading, setProgramsLoading] = useState(true);
  const [programsFallback, setProgramsFallback] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [studentIdHelpOpen, setStudentIdHelpOpen] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    let active = true;
    api("/programs/")
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : (data.results ?? []);
        if (list.length) setPrograms(list);
        else {
          setPrograms(FALLBACK_PROGRAMS);
          setProgramsFallback(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setPrograms(FALLBACK_PROGRAMS);
        setProgramsFallback(true);
      })
      .finally(() => {
        if (active) setProgramsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const set = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    const trimmedUsername = form.username.trim();
    if (step === 1) {
      if (trimmedUsername.length < 3) {
        setError({ title: "Check your username", message: "Username must be at least 3 characters." });
        return;
      }
      if (!/^32\d{5}$/.test(form.student_id)) {
        setError({ title: "Check your student ID", message: "Student ID must be exactly 7 digits starting with 32, for example 3240000." });
        return;
      }
      if (!form.program) {
        setError({ title: "Choose a program", message: "Choose a program from the list." });
        return;
      }
      setStep(2);
      return;
    }
    if (form.year_level && (!Number.isInteger(Number(form.year_level)) || Number(form.year_level) < 1 || Number(form.year_level) > 4)) {
      setError({ title: "Check your year level", message: "Year level must be between 1 and 4." });
      return;
    }
    if (form.bio.length > 500) {
      setError({ title: "Shorten your bio", message: "Bio cannot exceed 500 characters." });
      return;
    }
    const passwordValue = form.password.toLowerCase();
    const commonPasswords = new Set(["password", "12345678", "qwerty123", "password123", "123456789", "1234567890"]);
    const resemblesAccountInfo = [trimmedUsername, form.email].some((value) =>
      value && passwordValue.includes(value.toLowerCase()),
    );
    if (form.password.length < 8 || /^\d+$/.test(form.password) || commonPasswords.has(passwordValue) || resemblesAccountInfo) {
      setError({ title: "Choose a stronger password", message: "Use at least 8 characters and avoid common passwords, numbers only, or details from your account." });
      return;
    }
    if (form.password !== form.password_confirm) {
      setError({ title: "Check your password", message: "Passwords do not match." });
      return;
    }

    setBusy(true);
    try {
      await register({
        ...form,
        username: trimmedUsername,
        year_level: form.year_level ? Number(form.year_level) : null,
      });
      navigate("/login", {
        replace: true,
        state: { registrationSuccess: true, username: trimmedUsername },
      });
    } catch (submitError) {
      setError(submitError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-brand-deep p-[clamp(0.75rem,3vw,1.5rem)]">
      <section className="w-full max-w-xl rounded-2xl border border-line bg-card px-[clamp(1.25rem,5vw,3rem)] py-[clamp(1.5rem,5vw,3rem)] shadow-card-lg">
        <Link to="/" aria-label="SkillSwap home" className="mb-6 flex w-full justify-center text-ink">
          <img src="/brand/skillswap-logo.svg" alt="SkillSwap" className="auth-brand-logo h-12 w-auto" />
        </Link>
        <header className="mb-6 text-center">
          <h1 className="m-0 text-[clamp(1.55rem,4vw,2rem)] font-bold leading-tight text-ink">Create your account</h1>
          <p className={`${muted} mb-0 mt-2 text-sm`}>A couple of quick steps to get started.</p>
        </header>

        <div className="mb-6" aria-label={`Step ${step} of 2`}>
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted">
            <span>Step {step} of 2</span><span>{step === 1 ? "Your student details" : "Secure your account"}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} aria-label="Registration progress">
            <div className={`h-full rounded-full bg-accent transition-[width] duration-200 ${step === 1 ? "w-1/2" : "w-full"}`} />
          </div>
        </div>

        <form onSubmit={submit} className="grid gap-5">
          <Error error={error} />

          {step === 1 && <>
            <Field className={fieldClass} label="Username">
              <input
                className={panelInput}
                value={form.username}
                type="text"
                minLength={3}
                maxLength={150}
                autoComplete="username"
                placeholder="Choose a username"
                required
                onChange={set("username")}
              />
            </Field>

            <Field className={fieldClass} label="Email">
              <input
                className={panelInput}
                type="email"
                value={form.email}
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
                required
                onChange={set("email")}
              />
            </Field>

            <div className={fieldClass}>
              <div className="flex items-center gap-2">
                <label htmlFor="register-student-id">Student ID</label>
                <span className="relative inline-flex">
                  <button
                    type="button"
                    className="inline-flex size-8 items-center justify-center rounded-full border-0 bg-transparent p-1 text-muted hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    aria-label="Student ID requirements"
                    aria-expanded={studentIdHelpOpen}
                    aria-controls="student-id-help"
                    onClick={() => setStudentIdHelpOpen((open) => !open)}
                    onKeyDown={(event) => { if (event.key === "Escape") setStudentIdHelpOpen(false); }}
                  ><CircleHelp size={17} aria-hidden="true" /></button>
                  <span id="student-id-help" role="tooltip" hidden={!studentIdHelpOpen} onClick={() => setStudentIdHelpOpen(false)} className="absolute left-0 top-full z-10 mt-2 w-60 max-w-[calc(100vw-3rem)] rounded-lg border border-line bg-card px-3 py-2 text-xs font-normal leading-relaxed text-ink shadow-card">
                    Enter the seven-digit ID issued by your campus. It must start with 32.
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="register-student-id"
                  className={panelInput}
                  value={form.student_id}
                  minLength={7}
                  maxLength={7}
                  pattern="32[0-9]{5}"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g. 3240000"
                  required
                  onChange={set("student_id")}
                />
              </div>
            </div>

            <Field className={fieldClass} label="Program">
              <select
                className={panelInput}
                value={form.program}
                required
                disabled={programsLoading}
                onChange={set("program")}
              >
                <option value="">{programsLoading ? "Loading programs…" : "Choose your program"}</option>
                {programs.map((program) => (
                  <option key={program.code} value={program.code}>
                    {program.code} - {program.name}
                  </option>
                ))}
              </select>
            </Field>
          </>}

          {step === 2 && <>
            <div className={fieldClass}>
              <label htmlFor="register-password">Password</label>
              <div className="relative">
                <input
                  id="register-password"
                  className={`${panelInput} pr-12`}
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  required
                  onChange={set("password")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border-0 bg-transparent p-2 text-muted hover:bg-transparent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent"
                >
                  {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <Field className={fieldClass} label="Confirm password">
              <input
                className={panelInput}
                type="password"
                value={form.password_confirm}
                minLength={8}
                autoComplete="new-password"
                placeholder="Enter the same password again"
                required
                onChange={set("password_confirm")}
              />
            </Field>

            <Field className={fieldClass} label="Year level (optional)">
              <select
                className={panelInput}
                value={form.year_level}
                onChange={set("year_level")}
              >
                <option value="">Choose year level</option>
                {[1, 2, 3, 4].map((year) => (
                  <option key={year} value={year}>Year {year}</option>
                ))}
              </select>
            </Field>

            <Field className={fieldClass} label="Short bio (optional)">
              <textarea
                className={`${panelInput} min-h-24 resize-y`}
                value={form.bio}
                maxLength={500}
                rows={3}
                placeholder="What can you teach, and what would you like to learn?"
                onChange={set("bio")}
              />
            </Field>
          </>}

          <div className="grid grid-cols-2 gap-3">
            {step === 2 && <button type="button" className="min-h-11 rounded-[10px] border border-line bg-card px-3 py-2.5 font-semibold text-ink hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => { setError(null); setStep(1); }}>Back</button>}
            <button type="submit" className={`${btnPrimaryFull} mt-0 ${step === 1 ? "col-span-2" : ""}`} disabled={busy || (step === 1 && programsLoading)}>
              {step === 1 ? "Continue" : busy ? "Creating your account…" : "Create account"}
            </button>
          </div>
        </form>

        <p className={`${muted} mb-0 mt-6 text-center text-sm`}>
          Already registered? <Link to="/login" className="font-semibold text-accent underline-offset-4 hover:underline">Log in</Link>
        </p>
      </section>
    </main>
  );
}
