import { useEffect, useState } from "react";
import { useAuth } from "../App.jsx";
import { btnPrimary, Error, muted } from "../components/ui.jsx";
import "../styles.css";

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
    format: FORMAT_LABEL[u?.availability?.format] ? u.availability.format : "video",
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

function FlameIcon({ level, size = 45 }) {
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

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 3500);
    return () => clearTimeout(timer);
  }, [saved]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addSkill = (kind) => {
    const value = skillDraft[kind].trim();
    if (!value) return;
    const current = form[`skills_${kind}`];
    if (
      current.length >= 20 ||
      current.some((skill) => skill.toLowerCase() === value.toLowerCase())
    )
      return;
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

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateUser(form);
      setEditing(false);
      setSaved(true);
    } catch (saveError) {
      setError(saveError);
    } finally {
      setSaving(false);
    }
  };

  const initial = (user?.username?.[0] || "U").toUpperCase();

  return (
    <>
      <div className="profile-toolbar">
        <h1>{editing ? "Edit profile" : "Profile"}</h1>
        <div className="profile-actions">
          {editing ? (
            <>
              <button className="profile-ghost-btn" onClick={cancel}>
                Cancel
              </button>
              <button className={btnPrimary} onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </>
          ) : (
            <button
              className={btnPrimary}
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              Edit profile
            </button>
          )}
        </div>
      </div>

      <Error error={error} />
      {saved && (
        <p className="profile-success" role="status">
          Your profile has been updated.
        </p>
      )}

      {/* LANDSCAPE CONTAINER: Full-width horizontal banner + wide 2-column body */}
      <div className="mt-4 mb-8 flex flex-col gap-5">
        {/* TOP LANDSCAPE HEADER BAR: Identity on left, Streak on right */}
        <section className="flex flex-col justify-between gap-6 rounded-3xl border border-line bg-card p-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-2xl font-extrabold text-accent-ink">
              {initial}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="m-0 text-xl font-extrabold text-ink">{user.username}</h2>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold capitalize text-accent dark:bg-accent/15">
                  {user.role}
                </span>
              </div>
              <p className={`mt-0.5 mb-0 text-sm ${muted}`}>
                {user.email} · ID {user.student_id} · {user.program?.name ?? "No program"}
                {user.year_level ? ` (Year ${user.year_level})` : ""}
              </p>
              {user.headline && (
                <p className="mt-1 mb-0 text-sm font-medium text-ink">{user.headline}</p>
              )}
            </div>
          </div>

          {/* Right side of top bar: Streak */}
          <div className="flex items-center gap-4 border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <FlameIcon level={tier.level} size={42} />
            <div>
              <p className="profile-contrast-label m-0 text-lg font-extrabold">
                {currentCount}{" "}
                <span className="profile-contrast-label text-sm font-semibold">
                week streak
                </span>
              </p>
              <p className="profile-contrast-label m-0 text-[13px] font-medium">
                {tier.label} · Longest: {longestCount}w
              </p>
            </div>
          </div>
        </section>

        {/* BOTTOM LANDSCAPE BODY: Wide 2-Column Split inside One Unified Panel */}
        <section className="rounded-3xl border border-line bg-card p-6 sm:p-8">
          {editing ? (
            /* ---------- LANDSCAPE EDIT MODE ---------- */
            <div className="grid gap-8 md:grid-cols-2">
              {/* Left Column: About, Location, Availability, Links */}
              <div className="flex flex-col gap-5">
                <div>
                  <label className="profile-label" htmlFor="profile-headline">Headline</label>
                  <input
                    id="profile-headline"
                    className="profile-input"
                    value={form.headline}
                    maxLength={120}
                    onChange={set("headline")}
                    placeholder="e.g. CS junior learning product design"
                  />
                  <label className="profile-label profile-label--mt" htmlFor="profile-bio">Bio</label>
                  <textarea
                    id="profile-bio"
                    className="profile-input"
                    rows={3}
                    value={form.bio}
                    maxLength={500}
                    onChange={set("bio")}
                    placeholder="A short intro — who you are, what you're working on, what you'd like to swap."
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="profile-label" htmlFor="profile-location">Location</label>
                    <input
                      id="profile-location"
                      className="profile-input"
                      value={form.location}
                      maxLength={120}
                      onChange={set("location")}
                      placeholder="City or general area"
                    />
                  </div>
                  <div>
                    <label className="profile-label" htmlFor="profile-timezone">Time zone</label>
                    <input
                      id="profile-timezone"
                      className="profile-input"
                      value={form.timezone}
                      maxLength={64}
                      onChange={set("timezone")}
                      placeholder="e.g. Asia/Manila"
                    />
                  </div>
                </div>

                <div>
                  <label className="profile-label">Availability</label>
                  <div className="profile-days">
                    {DAYS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDay(d)}
                        className={`profile-day ${form.availability.days.includes(d) ? "profile-day--on" : ""}`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <label className="profile-label">Preferred format</label>
                  <select
                    className="profile-input"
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
              </div>

              {/* Right Column: Skills & Social Links */}
              <div className="flex min-w-0 flex-col gap-5 md:border-l md:border-line md:pl-8">
                <div>
                  <label className="profile-label">Skills I can teach</label>
                  <div className="profile-tags">
                    {form.skills_offered.map((s, i) => (
                      <span key={i} className="profile-tag">
                        {s}
                        <button
                          type="button"
                          className="profile-tag-remove"
                          onClick={() => removeSkill("offered", i)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="profile-add-row">
                    <input
                      className="profile-input"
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
                      className="profile-ghost-btn"
                      onClick={() => addSkill("offered")}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="profile-label">Skills I want to learn</label>
                  <div className="profile-tags">
                    {form.skills_wanted.map((s, i) => (
                      <span key={i} className="profile-tag">
                        {s}
                        <button
                          type="button"
                          className="profile-tag-remove"
                          onClick={() => removeSkill("wanted", i)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="profile-add-row">
                    <input
                      className="profile-input"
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
                      className="profile-ghost-btn"
                      onClick={() => addSkill("wanted")}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="profile-label" htmlFor="profile-linkedin">LinkedIn</label>
                  <input
                    id="profile-linkedin"
                    className="profile-input profile-input--mb"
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
                  <label className="profile-label" htmlFor="profile-github">GitHub</label>
                  <input
                    id="profile-github"
                    className="profile-input profile-input--mb"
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
                  <label className="profile-label" htmlFor="profile-website">Website</label>
                  <input
                    id="profile-website"
                    className="profile-input"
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
              </div>
            </div>
          ) : (
            /* ---------- LANDSCAPE VIEW MODE ---------- */
            <div className="grid gap-8 md:grid-cols-2">
              {/* Left Column: Bio, Location, Availability, Links */}
              <div className="divide-y divide-line">
                <div className="pb-4">
                  <p className="profile-contrast-label m-0 text-[13px] font-bold uppercase tracking-wider">
                  About
                  </p>
                  <p className="mt-1.5 mb-0 text-sm leading-relaxed text-ink">
                    {user.bio || <span className={muted}>No bio added yet.</span>}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <span className="profile-contrast-label text-sm font-semibold">Location & Time zone</span>
                  <span className="text-right text-sm text-ink">
                    {[user.location, user.timezone].filter(Boolean).join(" · ") || (
                      <span className={muted}>Not set</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <span className="profile-contrast-label text-sm font-semibold">Availability</span>
                  <span className="text-right text-sm text-ink">
                    {user.availability?.days?.length
                      ? `${user.availability.days.join(", ")} · ${
                          FORMAT_LABEL[user.availability.format] ?? user.availability.format
                        }`
                      : <span className={muted}>Not set</span>}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4">
                  <span className="profile-contrast-label text-sm font-semibold">Links</span>
                  <div className="flex flex-wrap justify-end gap-4">
                    {user.socials &&
                    Object.values(user.socials).some((value) => safeProfileUrl(value)) ? (
                      <>
                        {safeProfileUrl(user.socials.linkedin) && (
                          <a
                            className="profile-link text-sm"
                            href={safeProfileUrl(user.socials.linkedin)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            LinkedIn
                          </a>
                        )}
                        {safeProfileUrl(user.socials.github) && (
                          <a
                            className="profile-link text-sm"
                            href={safeProfileUrl(user.socials.github)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            GitHub
                          </a>
                        )}
                        {safeProfileUrl(user.socials.website) && (
                          <a
                            className="profile-link text-sm"
                            href={safeProfileUrl(user.socials.website)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Website
                          </a>
                        )}
                      </>
                    ) : (
                      <span className={`text-sm ${muted}`}>No links added.</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Skills Offered & Skills Wanted */}
              <div className="flex min-w-0 flex-col gap-6 divide-y divide-line md:border-l md:border-line md:pl-8">
                <div>
                  <p className="profile-contrast-label m-0 text-[13px] font-bold uppercase tracking-wider">
                    Skills I can teach
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {user.skills_offered?.length ? (
                      user.skills_offered.map((s, i) => (
                        <span key={i} className="profile-tag">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className={`text-sm ${muted}`}>Not added yet.</span>
                    )}
                  </div>
                </div>

                <div className="pt-5">
                  <p className="profile-contrast-label m-0 text-[13px] font-bold uppercase tracking-wider">
                    Skills I want to learn
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {user.skills_wanted?.length ? (
                      user.skills_wanted.map((s, i) => (
                        <span key={i} className="profile-tag">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className={`text-sm ${muted}`}>Not added yet.</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}