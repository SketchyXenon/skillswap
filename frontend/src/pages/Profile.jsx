import { useState } from "react";
import { useAuth } from "../App.jsx";
import {
  btnPrimary,
  cardBox,
  ConfirmActionDialog,
  Error,
  grid,
  muted,
  Toast,
} from "../components/ui.jsx";
import "../styles.css";
import {
  ConfirmActionDialog,
  Error,
  btnPrimary,
  btnSecondary,
  cardBox,
  grid,
  muted,
} from "../components/ui.jsx";

const FORMAT_LABEL = {
  video: "Video call",
  inperson: "In person",
  async: "Async",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const stringList = (value) =>
  Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];

const blankForm = (u) => ({
  headline: u?.headline ?? "",
  bio: u?.bio ?? "",
  location: u?.location ?? "",
  timezone: u?.timezone ?? "",
  skills_offered: stringList(u?.skills_offered),
  skills_wanted: stringList(u?.skills_wanted),
  availability: {
    days: Array.isArray(u?.availability?.days) ? u.availability.days : [],
    format: FORMAT_LABEL[u?.availability?.format]
      ? u.availability.format
      : "video",
  },
  socials: {
    linkedin: u?.socials?.linkedin ?? "",
    github: u?.socials?.github ?? "",
    website: u?.socials?.website ?? "",
  },
});

const safeProfileUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

function getStreakTier(weeks = 0) {
  if (weeks >= 15) return { level: "relentless", label: "Relentless" };
  if (weeks >= 7) return { level: "unstoppable", label: "Unstoppable" };
  if (weeks >= 4) return { level: "heating", label: "Heating Up" };
  if (weeks >= 1) return { level: "warming", label: "Warming Up" };
  return { level: "cold", label: "Inactive" };
}

function FlameIcon({ level, size = 28 }) {
  return (
    <svg
      className={`sp-flame is-${level}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="M13.5 2.2c.4 2.5-.8 4.4-2.3 5.9-1.3 1.3-2.2 2.4-2.2 4.1 0 1.4 1 2.6 2.4 2.8-.6-.8-.8-1.9-.3-2.9.5-1 1.5-1.6 2.1-2.5.9 1.1 1.8 2.3 1.8 3.9 0 2.5-2 4.5-4.5 4.5S6 16 6 13.5c0-3.2 2.1-5.6 4.2-7.7 1.3-1.3 2.5-2.4 3.3-3.6z"
      />
    </svg>
  );
}

const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-muted mb-1";

const inputClass =
  "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

const tagClass =
  "inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-accent-dark dark:bg-accent/15 dark:text-accent";

const ghostBtnClass = `${btnSecondary} text-sm`;

export default function Profile() {
  const { user, updateUser } = useAuth();
  const streak = user?.streak;
  const currentCount = streak?.current_count ?? 0;
  const longestCount = streak?.longest_count ?? 0;
  const tier = getStreakTier(currentCount);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => blankForm(user));
  const [skillDraft, setSkillDraft] = useState({ offered: "", wanted: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const noChangesMessage = error?.message?.includes("No changes detected")
    ? error.message
    : "";
  const originalForm = blankForm(user);
  const sameList = (left, right) =>
    left.length === right.length &&
    left.every((item, index) => item === right[index]);
  const changedFields = new Set([
    ...["headline", "bio", "location", "timezone"].filter(
      (key) => form[key] !== originalForm[key],
    ),
    ...(sameList(form.skills_offered, originalForm.skills_offered)
      ? []
      : ["skills_offered"]),
    ...(sameList(form.skills_wanted, originalForm.skills_wanted)
      ? []
      : ["skills_wanted"]),
    ...(sameList(form.availability.days, originalForm.availability.days)
      ? []
      : ["availability_days"]),
    ...(form.availability.format === originalForm.availability.format
      ? []
      : ["availability_format"]),
    ...["linkedin", "github", "website"]
      .filter((key) => form.socials[key] !== originalForm.socials[key])
      .map((key) => `social_${key}`),
  ]);
  const hasChanges = changedFields.size > 0;
  const changedFieldLabels = [
    ["headline", "Headline"],
    ["bio", "Bio"],
    ["location", "Location"],
    ["timezone", "Time zone"],
    ["skills_offered", "Skills to teach"],
    ["skills_wanted", "Skills to learn"],
    ["availability_days", "Available days"],
    ["availability_format", "Preferred format"],
    ["social_linkedin", "LinkedIn"],
    ["social_github", "GitHub"],
    ["social_website", "Website"],
  ]
    .filter(([key]) => changedFields.has(key))
    .map(([, label]) => label);
  const changedInputClass = (key, className = "profile-input") =>
    `${className}${changedFields.has(key) ? " profile-input--changed" : ""}`;

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setError(null);
  };

  const addSkill = (kind) => {
    const value = skillDraft[kind].trim();
    if (!value) return;
    const current = form[`skills_${kind}`];
    if (
      current.length >= 20 ||
      current.some((skill) => skill.toLowerCase() === value.toLowerCase())
    ) {
      return;
    }
    setForm((f) => ({
      ...f,
      [`skills_${kind}`]: [...current, value],
    }));
    setSkillDraft((s) => ({ ...s, [kind]: "" }));
  };

  const removeSkill = (kind, idx) =>
    setForm((f) => ({
      ...f,
      [`skills_${kind}`]: f[`skills_${kind}`].filter((_, i) => i !== idx),
    }));

  const toggleDay = (d) =>
    setForm((f) => ({
      ...f,
      availability: {
        ...f.availability,
        days: f.availability.days.includes(d)
          ? f.availability.days.filter((x) => x !== d)
          : [...f.availability.days, d],
      },
    }));

  const cancel = () => {
    setForm(blankForm(user));
    setSkillDraft({ offered: "", wanted: "" });
    setEditing(false);
    setError(null);
    setSaved(false);
  };

  const save = () => {
    setError(null);
    setConfirmSave(true);
  };

  const performSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateUser(form);
      setConfirmSave(false);
      setEditing(false);
      setSaved(true);
    } catch (saveError) {
      setError(saveError);
    } finally {
      setSaving(false);
    }
  };

  // ---------- EDIT MODE ----------
  if (editing) {
    return (
      <div className="space-y-6">
        <ConfirmActionDialog
          open={confirmSave}
          title="Save profile changes?"
          description={
            hasChanges
              ? `You changed: ${changedFieldLabels.join(", ")}. These updates will appear on your profile.`
              : "No profile fields have changed yet. Edit a field before saving."
          }
          confirmText="Save changes"
          tone="primary"
          inlineError={noChangesMessage}
          confirmDisabled={!hasChanges || saving}
          cancelText="Edit again"
          dismissOnBackdrop
          onCancel={() => {
            setConfirmSave(false);
            setError(null);
          }}
          onConfirm={performSave}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Edit profile
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={ghostBtnClass} onClick={cancel}>
              Cancel
            </button>
            <button
              type="button"
              className={btnPrimary}
              onClick={save}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
        <Error error={noChangesMessage ? null : error} />

        <Error error={error} />

        <div className={`${grid} mb-8`}>
          <section className={`${cardBox} space-y-2 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">{user.username}</h3>
            <p className="m-0 text-sm text-ink">{user.email}</p>
            <p className={`${muted} m-0 text-sm`}>
              Student ID {user.student_id} · {user.role}
            </p>
            <p className={`${muted} m-0 text-sm`}>
              {user.program?.name ?? "No program"}
              {user.year_level ? `, year ${user.year_level}` : ""}
            </p>
            <p className={`${muted} pt-2 text-xs`}>
              Name, email, Student ID, role, program and year level are managed
              by your institution and can&apos;t be edited here.
            </p>
          </section>

          <section className={`${cardBox} space-y-3 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">About me</h3>
            <div>
              <label className={labelClass} htmlFor="profile-headline">
                Headline
              </label>
              <input
                id="profile-headline"
                className={inputClass}
                value={form.headline}
                maxLength={120}
                onChange={set("headline")}
                placeholder="e.g. CS junior learning product design"
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-bio">
                Bio
              </label>
              <textarea
                id="profile-bio"
                className={`${inputClass} resize-y`}
                rows={4}
                value={form.bio}
                maxLength={500}
                onChange={set("bio")}
                placeholder="A short intro — who you are, what you're working on, what you'd like to swap."
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-location">
                Location
              </label>
              <input
                id="profile-location"
                className={inputClass}
                value={form.location}
                maxLength={120}
                onChange={set("location")}
                placeholder="City or general area"
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-timezone">
                Time zone
              </label>
              <input
                id="profile-timezone"
                className={inputClass}
                value={form.timezone}
                maxLength={64}
                onChange={set("timezone")}
                placeholder="e.g. Asia/Manila"
              />
            </div>
          </section>

          <section className={`${cardBox} space-y-3 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">
              Skills I can teach
            </h3>
            <div className="flex flex-wrap gap-2">
              {form.skills_offered.map((s, i) => (
                <span key={`${s}-${i}`} className={tagClass}>
                  {s}
                  <button
                    type="button"
                    aria-label={`Remove ${s}`}
                    className="ml-0.5 inline-flex size-4 items-center justify-center rounded-full border-0 bg-transparent p-0 text-xs leading-none text-current opacity-70 transition hover:bg-black/10 hover:opacity-100"
                    onClick={() => removeSkill("offered", i)}
                  >
                    ×
                  </button>
                </span>
              ))}
              {form.skills_offered.length === 0 && (
                <p className={`${muted} m-0 text-sm`}>
                  Add the skills you can help others with.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                className={inputClass}
                value={skillDraft.offered}
                maxLength={60}
                onChange={(e) =>
                  setSkillDraft((s) => ({ ...s, offered: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill("offered");
                  }
                }}
                placeholder="Add a skill, press Enter"
              />
              <button
                type="button"
                className={`${ghostBtnClass} shrink-0`}
                onClick={() => addSkill("offered")}
              >
                Add
              </button>
            </div>
          </section>

          <section className={`${cardBox} space-y-3 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">
              Skills I want to learn
            </h3>
            <div className="flex flex-wrap gap-2">
              {form.skills_wanted.map((s, i) => (
                <span key={`${s}-${i}`} className={tagClass}>
                  {s}
                  <button
                    type="button"
                    aria-label={`Remove ${s}`}
                    className="ml-0.5 inline-flex size-4 items-center justify-center rounded-full border-0 bg-transparent p-0 text-xs leading-none text-current opacity-70 transition hover:bg-black/10 hover:opacity-100"
                    onClick={() => removeSkill("wanted", i)}
                  >
                    ×
                  </button>
                </span>
              ))}
              {form.skills_wanted.length === 0 && (
                <p className={`${muted} m-0 text-sm`}>
                  Add the skills you&apos;d like someone to teach you.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                className={inputClass}
                value={skillDraft.wanted}
                maxLength={60}
                onChange={(e) =>
                  setSkillDraft((s) => ({ ...s, wanted: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill("wanted");
                  }
                }}
                placeholder="Add a skill, press Enter"
              />
              <button
                type="button"
                className={`${ghostBtnClass} shrink-0`}
                onClick={() => addSkill("wanted")}
              >
                Add
              </button>
            </div>
          </section>

          <section className={`${cardBox} space-y-4 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">Availability</h3>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const active = form.availability.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={
                      active
                        ? "rounded-full border border-accent bg-accent px-3.5 py-1 text-sm font-medium text-accent-ink transition"
                        : "rounded-full border border-line bg-transparent px-3.5 py-1 text-sm font-medium text-ink transition hover:border-accent hover:text-accent"
                    }
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-format">
                Preferred format
              </label>
              <select
                id="profile-format"
                className={inputClass}
                value={form.availability.format}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    availability: { ...f.availability, format: e.target.value },
                  }))
                }
              >
                <option value="video">Video call</option>
                <option value="inperson">In person</option>
                <option value="async">Async (chat / messages)</option>
              </select>
            </div>
          </section>

          <section className={`${cardBox} space-y-3 p-5`}>
            <h3 className="m-0 text-lg font-bold text-ink">Links</h3>
            <div>
              <label className={labelClass} htmlFor="profile-linkedin">
                LinkedIn
              </label>
              <input
                id="profile-linkedin"
                className={inputClass}
                type="url"
                maxLength={300}
                value={form.socials.linkedin}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    socials: { ...f.socials, linkedin: e.target.value },
                  }))
                }
                placeholder="https://linkedin.com/in/…"
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-github">
                GitHub
              </label>
              <input
                id="profile-github"
                className={inputClass}
                type="url"
                maxLength={300}
                value={form.socials.github}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    socials: { ...f.socials, github: e.target.value },
                  }))
                }
                placeholder="https://github.com/…"
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="profile-website">
                Website
              </label>
              <input
                id="profile-website"
                className={inputClass}
                type="url"
                maxLength={300}
                value={form.socials.website}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    socials: { ...f.socials, website: e.target.value },
                  }))
                }
                placeholder="https://…"
              />
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ---------- VIEW MODE ----------
  const socialLinks = [
    { key: "linkedin", label: "LinkedIn" },
    { key: "github", label: "GitHub" },
    { key: "website", label: "Website" },
  ]
    .map(({ key, label }) => ({
      key,
      label,
      href: safeProfileUrl(user?.socials?.[key]),
    }))
    .filter((item) => Boolean(item.href));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Profile
        </h1>
        <button
          type="button"
          className={btnPrimary}
          onClick={() => setEditing(true)}
        >
          Edit profile
        </button>
      </div>

      {saved && (
        <p
          role="status"
          className="m-0 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          Your profile has been updated.
        </p>
      )}

      <div className={`${grid} mb-8`}>
        <section className={`${cardBox} space-y-2 p-5`}>
          <h3 className="m-0 text-lg font-bold text-ink">{user.username}</h3>
          {user.headline && (
            <p className={`${muted} m-0 text-sm`}>{user.headline}</p>
          )}
          <p className="m-0 text-sm text-ink">{user.email}</p>
          <p className={`${muted} m-0 text-sm`}>
            Student ID {user.student_id} · {user.role}
          </p>
          <p className={`${muted} m-0 text-sm`}>
            {user.program?.name ?? "No program"}
            {user.year_level ? `, year ${user.year_level}` : ""}
          </p>
          {user.bio && (
            <p className="m-0 pt-1 text-sm leading-relaxed text-ink">
              {user.bio}
            </p>
          )}
          {(user.location || user.timezone) && (
            <p className={`${muted} m-0 pt-1 text-xs`}>
              {[user.location, user.timezone].filter(Boolean).join(" · ")}
            </p>
          )}
        </section>

        <section
          className={`${cardBox} sp-streak-card is-${tier.level} space-y-2 p-5`}
        >
          <div className="sp-streak-top">
            <h3 className="m-0 text-lg font-bold text-ink">Progress</h3>
            <FlameIcon level={tier.level} size={40} />
          </div>
          <p className="profile-streak sp-streak-val m-0">
            {currentCount}
            <span className={`${muted} text-base font-medium`}>
              {" "}
              week streak · {tier.label}
            </span>
          </p>
          <p className={`${muted} m-0 text-sm`}>
            Longest streak: {longestCount} weeks
          </p>
          <p className={`${muted} m-0 text-xs`}>
            Complete at least one session per week to keep the streak alive.
          </p>
        </section>

        <section className={`${cardBox} space-y-3 p-5`}>
          <h3 className="m-0 text-lg font-bold text-ink">Skills I can teach</h3>
          {user.skills_offered?.length ? (
            <div className="flex flex-wrap gap-2">
              {user.skills_offered.map((s, i) => (
                <span key={`${s}-${i}`} className={tagClass}>
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className={`${muted} m-0 text-sm`}>Not added yet.</p>
          )}
        </section>

        <section className={`${cardBox} space-y-3 p-5`}>
          <h3 className="m-0 text-lg font-bold text-ink">
            Skills I want to learn
          </h3>
          {user.skills_wanted?.length ? (
            <div className="flex flex-wrap gap-2">
              {user.skills_wanted.map((s, i) => (
                <span key={`${s}-${i}`} className={tagClass}>
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className={`${muted} m-0 text-sm`}>Not added yet.</p>
          )}
        </section>

        <section className={`${cardBox} space-y-2 p-5`}>
          <h3 className="m-0 text-lg font-bold text-ink">Availability</h3>
          {user.availability?.days?.length ? (
            <p className="m-0 text-sm font-medium text-ink">
              {user.availability.days.join(", ")}
            </p>
          ) : (
            <p className={`${muted} m-0 text-sm`}>Not set.</p>
          )}
          {user.availability?.format && (
            <p className={`${muted} m-0 text-sm`}>
              Prefers{" "}
              {FORMAT_LABEL[user.availability.format] ??
                user.availability.format}
            </p>
          )}
        </section>

        <section className={`${cardBox} space-y-2 p-5`}>
          <h3 className="m-0 text-lg font-bold text-ink">Links</h3>
          {socialLinks.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {socialLinks.map(({ key, label, href }) => (
                <li key={key}>
                  <a
                    className="text-sm font-medium text-accent underline underline-offset-2 hover:text-accent-dark"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${muted} m-0 text-sm`}>No links added.</p>
          )}
        </section>
      </div>
    </div>
  );
}
