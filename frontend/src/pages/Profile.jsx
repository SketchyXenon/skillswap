import { useState } from "react";
import { useAuth } from "../App.jsx";
import { btnPrimary, cardBox, grid, muted } from "../components/ui.jsx";
import "../styles.css";

const FORMAT_LABEL = {
  video: "Video call",
  inperson: "In person",
  async: "Async",
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const blankForm = (u) => ({
  headline: u?.headline ?? "",
  bio: u?.bio ?? "",
  location: u?.location ?? "",
  timezone: u?.timezone ?? "",
  skills_offered: u?.skills_offered ?? [],
  skills_wanted: u?.skills_wanted ?? [],
  availability: u?.availability ?? { days: [], format: "video" },
  socials: u?.socials ?? { linkedin: "", github: "", website: "" },
});

export default function Profile() {
  const { user, logout, updateUser } = useAuth();
  const streak = user?.streak;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => blankForm(user));
  const [skillDraft, setSkillDraft] = useState({ offered: "", wanted: "" });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addSkill = (kind) => {
    const value = skillDraft[kind].trim();
    if (!value) return;
    setForm((f) => ({
      ...f,
      [`skills_${kind}`]: [...f[`skills_${kind}`], value],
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
  };

  const save = () => {
    // TODO: wire to your real save (API call, or expose updateUser() from useAuth).
    updateUser?.(form);
    setEditing(false);
  };

  // ---------- EDIT MODE ----------
  if (editing) {
    return (
      <>
        <div className="profile-toolbar">
          <h1>Edit profile</h1>
          <div className="profile-actions">
            <button className="profile-ghost-btn" onClick={cancel}>
              Cancel
            </button>
            <button className={btnPrimary} onClick={save}>
              Save changes
            </button>
          </div>
        </div>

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
            <label className="profile-label">Headline</label>
            <input
              className="profile-input"
              value={form.headline}
              onChange={set("headline")}
              placeholder="e.g. CS junior learning product design"
            />
            <label className="profile-label profile-label--mt">Bio</label>
            <textarea
              className="profile-input"
              rows={4}
              value={form.bio}
              onChange={set("bio")}
              placeholder="A short intro — who you are, what you're working on, what you'd like to swap."
            />
          </section>

          <section className={cardBox}>
            <h3>Skills I can teach</h3>
            <div className="profile-tags">
              {form.skills_offered.map((s, i) => (
                <span key={i} className="profile-tag">
                  {s}
                  <button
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
                className="profile-input"
                value={skillDraft.offered}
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
                className="profile-ghost-btn"
                onClick={() => addSkill("offered")}
              >
                Add
              </button>
            </div>
          </section>

          <section className={cardBox}>
            <h3>Skills I want to learn</h3>
            <div className="profile-tags">
              {form.skills_wanted.map((s, i) => (
                <span key={i} className="profile-tag">
                  {s}
                  <button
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
                className="profile-input"
                value={skillDraft.wanted}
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
                className="profile-ghost-btn"
                onClick={() => addSkill("wanted")}
              >
                Add
              </button>
            </div>
          </section>

          <section className={cardBox}>
            <h3>Availability</h3>
            <div className="profile-days">
              {DAYS.map((d) => (
                <button
                  key={d}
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
          </section>

          <section className={cardBox}>
            <h3>Links</h3>
            <label className="profile-label">LinkedIn</label>
            <input
              className="profile-input profile-input--mb"
              value={form.socials.linkedin}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  socials: { ...f.socials, linkedin: e.target.value },
                }))
              }
              placeholder="https://linkedin.com/in/…"
            />
            <label className="profile-label">GitHub</label>
            <input
              className="profile-input profile-input--mb"
              value={form.socials.github}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  socials: { ...f.socials, github: e.target.value },
                }))
              }
              placeholder="https://github.com/…"
            />
            <label className="profile-label">Website</label>
            <input
              className="profile-input"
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

        <section className={cardBox}>
          <h3>Progress</h3>
          <p className="profile-streak">
            {streak?.current_count ?? 0}
            <span className={muted}> week streak</span>
          </p>
          <p className={muted}>
            Longest streak: {streak?.longest_count ?? 0} weeks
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
          {user.socials && Object.values(user.socials).some(Boolean) ? (
            <ul className="profile-links-list">
              {user.socials.linkedin && (
                <li>
                  <a
                    className="profile-link"
                    href={user.socials.linkedin}
                    target="_blank"
                    rel="noreferrer"
                  >
                    LinkedIn
                  </a>
                </li>
              )}
              {user.socials.github && (
                <li>
                  <a
                    className="profile-link"
                    href={user.socials.github}
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub
                  </a>
                </li>
              )}
              {user.socials.website && (
                <li>
                  <a
                    className="profile-link"
                    href={user.socials.website}
                    target="_blank"
                    rel="noreferrer"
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
