import { useState } from "react";
import { useAuth } from "../App.jsx";
import { btnPrimary, cardBox, ConfirmActionDialog, Error, grid, muted, Toast } from "../components/ui.jsx";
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

function FlameIcon({ level }) {
  return (
    <svg
      className={`sp-flame is-${level}`}
      viewBox="0 0 24 24"
      width="28"
      height="28"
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
  const [confirmSave, setConfirmSave] = useState(false);
  const noChangesMessage = error?.message?.includes("No changes detected") ? error.message : "";
  const originalForm = blankForm(user);
  const sameList = (left, right) => left.length === right.length && left.every((item, index) => item === right[index]);
  const changedFields = new Set([
    ...(["headline", "bio", "location", "timezone"].filter((key) => form[key] !== originalForm[key])),
    ...(sameList(form.skills_offered, originalForm.skills_offered) ? [] : ["skills_offered"]),
    ...(sameList(form.skills_wanted, originalForm.skills_wanted) ? [] : ["skills_wanted"]),
    ...(sameList(form.availability.days, originalForm.availability.days) ? [] : ["availability_days"]),
    ...(form.availability.format === originalForm.availability.format ? [] : ["availability_format"]),
    ...(["linkedin", "github", "website"].filter((key) => form.socials[key] !== originalForm.socials[key]).map((key) => `social_${key}`)),
  ]);
  const hasChanges = changedFields.size > 0;
  const changedFieldLabels = [
    ["headline", "Headline"], ["bio", "Bio"], ["location", "Location"], ["timezone", "Time zone"],
    ["skills_offered", "Skills to teach"], ["skills_wanted", "Skills to learn"],
    ["availability_days", "Available days"], ["availability_format", "Preferred format"],
    ["social_linkedin", "LinkedIn"], ["social_github", "GitHub"], ["social_website", "Website"],
  ].filter(([key]) => changedFields.has(key)).map(([, label]) => label);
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
    if (current.length >= 20 || current.some((skill) => skill.toLowerCase() === value.toLowerCase())) return;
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
      <>
        <ConfirmActionDialog
          open={confirmSave}
          title="Save profile changes?"
          description={hasChanges
            ? `You changed: ${changedFieldLabels.join(", ")}. These updates will appear on your profile.`
            : "No profile fields have changed yet. Edit a field before saving."}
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
        <div className="profile-toolbar">
          <h1>Edit profile</h1>
          <div className="profile-actions">
            <button className="profile-ghost-btn" onClick={cancel}>
              Cancel
            </button>
            <button className={btnPrimary} onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
        <Error error={noChangesMessage ? null : error} />

        <div className={`${grid} profile-section-grid`}>
          <section className={cardBox}>
            <h3>{user.username}</h3>
            <p>{user.email}</p>
            <p className={muted}>
              Student ID {user.student_id} · {user.role}
            </p>
            <p className={muted}>
              {user.program?.name ?? "No program"}
              {user.year_level ? `, year ${user.year_level}` : ""}
            </p>
            <p className="profile-readonly-note">
              Name, email, Student ID, role, program and year level are managed
              by your institution and can't be edited here.
            </p>
          </section>

          <section className={cardBox}>
            <h3>About me</h3>
            <label className="profile-label" htmlFor="profile-headline">Headline{changedFields.has("headline") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-headline"
              className={changedInputClass("headline")}
              value={form.headline}
              maxLength={120}
              onChange={set("headline")}
              placeholder="e.g. CS junior learning product design"
            />
            <label className="profile-label profile-label--mt" htmlFor="profile-bio">Bio{changedFields.has("bio") && <span className="profile-change-mark">Changed</span>}</label>
            <textarea
              id="profile-bio"
              className={changedInputClass("bio")}
              rows={4}
              value={form.bio}
              maxLength={500}
              onChange={set("bio")}
              placeholder="A short intro — who you are, what you're working on, what you'd like to swap."
            />
            <label className="profile-label profile-label--mt" htmlFor="profile-location">Location{changedFields.has("location") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-location"
              className={changedInputClass("location")}
              value={form.location}
              maxLength={120}
              onChange={set("location")}
              placeholder="City or general area"
            />
            <label className="profile-label profile-label--mt" htmlFor="profile-timezone">Time zone{changedFields.has("timezone") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-timezone"
              className={changedInputClass("timezone")}
              value={form.timezone}
              maxLength={64}
              onChange={set("timezone")}
              placeholder="e.g. Asia/Manila"
            />
          </section>

          <section className={cardBox}>
            <h3>Skills I can teach</h3>
            <div className={`profile-tags${changedFields.has("skills_offered") ? " profile-tags--changed" : ""}`}>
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
              {form.skills_offered.length === 0 && (
                <p className={muted}>
                  Add the skills you can help others with.
                </p>
              )}
            </div>
            <div className="profile-add-row">
              <input
                className={changedInputClass("skills_offered")}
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
          </section>

          <section className={cardBox}>
            <h3>Skills I want to learn</h3>
            <div className={`profile-tags${changedFields.has("skills_wanted") ? " profile-tags--changed" : ""}`}>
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
              {form.skills_wanted.length === 0 && (
                <p className={muted}>
                  Add the skills you'd like someone to teach you.
                </p>
              )}
            </div>
            <div className="profile-add-row">
              <input
                className={changedInputClass("skills_wanted")}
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
          </section>

          <section className={cardBox}>
            <h3>Availability</h3>
            <div className={`profile-days${changedFields.has("availability_days") ? " profile-days--changed" : ""}`}>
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
            <label className="profile-label">Preferred format{changedFields.has("availability_format") && <span className="profile-change-mark">Changed</span>}</label>
            <select
              className={changedInputClass("availability_format")}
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
          </section>

          <section className={cardBox}>
            <h3>Links</h3>
            <label className="profile-label" htmlFor="profile-linkedin">LinkedIn{changedFields.has("social_linkedin") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-linkedin"
              className={changedInputClass("social_linkedin", "profile-input profile-input--mb")}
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
            <label className="profile-label" htmlFor="profile-github">GitHub{changedFields.has("social_github") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-github"
              className={changedInputClass("social_github", "profile-input profile-input--mb")}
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
            <label className="profile-label" htmlFor="profile-website">Website{changedFields.has("social_website") && <span className="profile-change-mark">Changed</span>}</label>
            <input
              id="profile-website"
              className={changedInputClass("social_website")}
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
          </section>
        </div>
      </>
    );
  }

  // ---------- VIEW MODE ----------
  return (
    <>
      <div className="profile-toolbar">
        <h1>Profile</h1>
        <button className={btnPrimary} onClick={() => setEditing(true)}>
          Edit profile
        </button>
      </div>
      <Toast message={saved ? "Profile updated successfully." : ""} onDismiss={() => setSaved(false)} />

      <div
        className={`${grid} profile-section-grid profile-section-grid--view`}
      >
        <section className={cardBox}>
          <h3>{user.username}</h3>
          {user.headline && <p className={muted}>{user.headline}</p>}
          <p>{user.email}</p>
          <p className={muted}>
            Student ID {user.student_id} · {user.role}
          </p>
          <p className={muted}>
            {user.program?.name ?? "No program"}
            {user.year_level ? `, year ${user.year_level}` : ""}
          </p>
          {user.bio && <p className="profile-bio">{user.bio}</p>}
          {(user.location || user.timezone) && (
            <p className={muted}>
              {[user.location, user.timezone].filter(Boolean).join(" · ")}
            </p>
          )}
        </section>

        <section className={`${cardBox} sp-streak-card is-${tier.level}`}>
          <div className="sp-streak-top">
            <h3>Progress</h3>
            <FlameIcon level={tier.level} />
          </div>
          <p className="profile-streak sp-streak-val">
            {currentCount}
            <span className={muted}> week streak · {tier.label}</span>
          </p>
          <p className={muted}>
            Longest streak: {longestCount} weeks
          </p>
          <p className={muted}>
            Complete at least one session per week to keep the streak alive.
          </p>
        </section>

        <section className={cardBox}>
          <h3>Skills I can teach</h3>
          {user.skills_offered?.length ? (
            <div className="profile-tags profile-tags--static">
              {user.skills_offered.map((s, i) => (
                <span key={i} className="profile-tag">
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className={muted}>Not added yet.</p>
          )}
        </section>

        <section className={cardBox}>
          <h3>Skills I want to learn</h3>
          {user.skills_wanted?.length ? (
            <div className="profile-tags profile-tags--static">
              {user.skills_wanted.map((s, i) => (
                <span key={i} className="profile-tag">
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className={muted}>Not added yet.</p>
          )}
        </section>

        <section className={cardBox}>
          <h3>Availability</h3>
          {user.availability?.days?.length ? (
            <p>{user.availability.days.join(", ")}</p>
          ) : (
            <p className={muted}>Not set.</p>
          )}
          {user.availability?.format && (
            <p className={muted}>
              Prefers{" "}
              {FORMAT_LABEL[user.availability.format] ??
                user.availability.format}
            </p>
          )}
        </section>

        <section className={cardBox}>
          <h3>Links</h3>
          {user.socials && Object.values(user.socials).some((value) => safeProfileUrl(value)) ? (
            <ul className="profile-links-list">
              {safeProfileUrl(user.socials.linkedin) && (
                <li>
                  <a
                    className="profile-link"
                    href={safeProfileUrl(user.socials.linkedin)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LinkedIn
                  </a>
                </li>
              )}
              {safeProfileUrl(user.socials.github) && (
                <li>
                  <a
                    className="profile-link"
                    href={safeProfileUrl(user.socials.github)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub
                  </a>
                </li>
              )}
              {safeProfileUrl(user.socials.website) && (
                <li>
                  <a
                    className="profile-link"
                    href={safeProfileUrl(user.socials.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Website
                  </a>
                </li>
              )}
            </ul>
          ) : (
            <p className={muted}>No links added.</p>
          )}
        </section>
      </div>
    </>
  );
}
