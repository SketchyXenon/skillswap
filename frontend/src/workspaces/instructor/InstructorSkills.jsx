import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";
import { api } from "../../api.js";
import {
  Error as ErrorAlert,
  Field,
  Toast,
  btnPrimary,
  muted,
  tagDefault,
} from "../../components/ui.jsx";
import {
  Avatar,
  EmptyState,
  PageHeader,
  fullName,
  useLoad,
} from "./parts.jsx";

const LEVELS = [
  ["BEGINNER", "Beginner"],
  ["INTERMEDIATE", "Intermediate"],
  ["ADVANCED", "Advanced"],
];

const input = "w-full";

// Plain form box: no colored background.
const formBox =
  "rounded-2xl border border-line bg-transparent p-[clamp(1.25rem,3vw,1.75rem)]";

// Original navy palette, used only for "Recently uploaded".
const navyBox =
  "relative overflow-hidden rounded-2xl bg-brand-deep p-[clamp(1.25rem,3vw,1.75rem)] text-white shadow-card-lg";

// Turns the date and time pickers into the text the backend stores,
// e.g. "Mon, Dec 15, 2026, 3:00 PM - 5:00 PM".
function formatAvailability(date, start, end) {
  if (!date) return "";
  const day = new Date(`${date}T00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = (value) =>
    new Date(`${date}T${value}`).toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  if (start && end) return `${day}, ${time(start)} - ${time(end)}`;
  if (start) return `${day}, from ${time(start)}`;
  if (end) return `${day}, until ${time(end)}`;
  return day;
}

// Search-as-you-type student chooser.
function StudentPicker({ selected, onSelect }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (selected) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      api(`/instructor/students/?q=${encodeURIComponent(query.trim())}`)
        .then((list) => active && setResults(list))
        .catch(() => active && setResults([]));
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selected]);

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-accent bg-white px-3 py-2">
        <Avatar user={selected} />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate font-semibold text-slate-900">{fullName(selected)}</p>
          <p className="m-0 truncate text-xs text-slate-500">
            {selected.student_id}
            {selected.program_code ? `, ${selected.program_code}` : ""}
          </p>
        </div>
        <button
          type="button"
          aria-label="Choose a different student"
          onClick={() => onSelect(null)}
          className="flex size-8 items-center justify-center rounded-full border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <input
        type="search"
        className={input}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by name, username or ID"
      />
      <ul className="mb-0 mt-2 max-h-44 list-none divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 bg-white p-0">
        {results.length === 0 && (
          <li className="px-3 py-2 text-sm text-slate-500">No students found.</li>
        )}
        {results.map((student) => (
          <li key={student.id}>
            <button
              type="button"
              onClick={() => onSelect(student)}
              className="flex w-full items-center gap-3 rounded-none border-0 bg-transparent px-3 py-2 text-left font-normal text-slate-900 hover:bg-accent-soft"
            >
              <Avatar user={student} className="size-7 text-xs" />
              <span className="min-w-0 flex-1 truncate">{fullName(student)}</span>
              <span className="text-xs text-slate-500">{student.student_id}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function InstructorSkills() {
  const catalog = useLoad("/instructor/skills/");
  const programs = useLoad("/programs/");
  const offers = useLoad("/instructor/offers/");

  const [skillForm, setSkillForm] = useState({ name: "", category: "", program: "" });
  const [skillError, setSkillError] = useState(null);
  const [skillOk, setSkillOk] = useState("");
  const [skillBusy, setSkillBusy] = useState(false);

  const blankOffer = {
    student: null,
    skill: "",
    level: "BEGINNER",
    description: "",
    availDate: "",
    availStart: "",
    availEnd: "",
  };
  const [offerForm, setOfferForm] = useState(blankOffer);
  const [offerError, setOfferError] = useState(null);
  const [offerOk, setOfferOk] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);

  const setSkill = (key) => (event) =>
    setSkillForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setOffer = (key) => (event) =>
    setOfferForm((prev) => ({ ...prev, [key]: event.target.value }));

  async function addSkill(event) {
    event.preventDefault();
    setSkillError(null);
    setSkillOk("");
    setSkillBusy(true);
    try {
      const created = await api("/instructor/skills/", {
        method: "POST",
        body: {
          name: skillForm.name.trim(),
          category: skillForm.category.trim(),
          program: Number(skillForm.program),
        },
      });
      catalog.setData((list) =>
        [...(list ?? []), created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSkillOk(`${created.name} is now in the catalog.`);
      setSkillForm({ name: "", category: "", program: "" });
    } catch (requestError) {
      setSkillError(requestError);
    } finally {
      setSkillBusy(false);
    }
  }

  async function uploadOffer(event) {
    event.preventDefault();
    setOfferError(null);
    setOfferOk("");
    if (!offerForm.student) {
      setOfferError({ title: "Choose a student", message: "Pick the student this skill is for." });
      return;
    }
    const { availDate, availStart, availEnd } = offerForm;
    if ((availStart || availEnd) && !availDate) {
      setOfferError({ title: "Choose a date", message: "Pick a date for the availability time." });
      return;
    }
    if (availStart && availEnd && availEnd <= availStart) {
      setOfferError({ title: "Check the times", message: "The end time must be after the start time." });
      return;
    }
    const availability = formatAvailability(availDate, availStart, availEnd);
    setOfferBusy(true);
    try {
      const created = await api("/instructor/offers/", {
        method: "POST",
        body: {
          student: offerForm.student.id,
          skill: Number(offerForm.skill),
          level: offerForm.level,
          description: offerForm.description.trim(),
          availability,
        },
      });
      offers.setData((list) => [created, ...(list ?? [])]);
      setOfferOk(`${created.skill_name} was added for ${fullName(offerForm.student)}.`);
      setOfferForm(blankOffer);
    } catch (requestError) {
      setOfferError(requestError);
    } finally {
      setOfferBusy(false);
    }
  }

  const skills = catalog.data ?? [];
  const programList = programs.data ?? [];

  return (
    <section>
      <PageHeader
        title="Skills"
        subtitle="Grow the skill catalog and upload skills on behalf of students so they can start matching."
      />

      {/* Each form is its own full-width row. */}
      <div className="flex flex-col gap-5">
        <section className={formBox}>
          <h2 className="mb-4 mt-0">Upload a skill for a student</h2>
          <form onSubmit={uploadOffer} className="flex flex-col gap-4">
            <ErrorAlert error={offerError} className="mb-0" />

            <div className="flex flex-col gap-[0.2rem] text-[0.9rem]">
              <span>Student</span>
              <StudentPicker
                selected={offerForm.student}
                onSelect={(student) => setOfferForm((prev) => ({ ...prev, student }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Skill">
                <select className={input} value={offerForm.skill} onChange={setOffer("skill")} required>
                  <option value="">Choose a skill</option>
                  {skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>{skill.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Level">
                <select className={input} value={offerForm.level} onChange={setOffer("level")}>
                  {LEVELS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="What can they teach?">
              <textarea
                className={input}
                rows={3}
                maxLength={500}
                value={offerForm.description}
                onChange={setOffer("description")}
                required
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Availability date (optional)">
                <input
                  type="date"
                  className={input}
                  value={offerForm.availDate}
                  onChange={setOffer("availDate")}
                />
              </Field>
              <Field label="From (optional)">
                <input
                  type="time"
                  className={input}
                  value={offerForm.availStart}
                  onChange={setOffer("availStart")}
                />
              </Field>
              <Field label="Until (optional)">
                <input
                  type="time"
                  className={input}
                  value={offerForm.availEnd}
                  onChange={setOffer("availEnd")}
                />
              </Field>
            </div>

            <button type="submit" className={`${btnPrimary} self-start`} disabled={offerBusy}>
              {offerBusy ? "Uploading…" : "Upload skill"}
            </button>
          </form>
        </section>

        <section className={formBox}>
          <h2 className="mb-4 mt-0">Add a skill to the catalog</h2>
          <form onSubmit={addSkill} className="flex flex-col gap-4">
            <ErrorAlert error={skillError} className="mb-0" />

            <Field label="Skill name">
              <input
                className={input}
                maxLength={100}
                value={skillForm.name}
                onChange={setSkill("name")}
                placeholder="AutoCAD 2D drafting"
                required
              />
            </Field>
            <Field label="Category (optional)">
              <input
                className={input}
                maxLength={60}
                value={skillForm.category}
                onChange={setSkill("category")}
                placeholder="Drafting"
              />
            </Field>
            <Field label="Program">
              <select className={input} value={skillForm.program} onChange={setSkill("program")} required>
                <option value="">Choose a program</option>
                {programList.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.code}{program.name ? `: ${program.name}` : ""}
                  </option>
                ))}
              </select>
            </Field>

            <button type="submit" className={`${btnPrimary} self-start`} disabled={skillBusy}>
              {skillBusy ? "Adding…" : "Add to catalog"}
            </button>
          </form>

          <p className={`${muted} mb-0 mt-5 text-sm`}>
            {skills.length} {skills.length === 1 ? "skill" : "skills"} in the catalog.
          </p>
        </section>
      </div>

      <Toast message={offerOk || skillOk} onDismiss={() => { setOfferOk(""); setSkillOk(""); }} />

      <section className={`${navyBox} mt-8`}>
        <h2 className="mb-3 mt-0 text-white">Recently uploaded</h2>
        <ErrorAlert error={offers.error} />
        {!offers.loading && (offers.data ?? []).length === 0 ? (
          <div className="rounded-lg bg-white text-slate-900">
            <EmptyState Icon={BookOpen} title="No skills uploaded yet">
              Skills you upload for students will be listed here.
            </EmptyState>
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {(offers.data ?? []).slice(0, 10).map((offer) => (
              <li key={offer.id} className="flex gap-3 rounded-[10px] border border-white/20 bg-white p-4">
                <Avatar user={offer.student} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="m-0 font-semibold text-slate-900">{offer.skill_name}</p>
                    <span className={`${tagDefault} mb-0!`}>
                      {offer.level.charAt(0) + offer.level.slice(1).toLowerCase()}
                    </span>
                  </div>
                  <p className="m-0 text-sm text-slate-600">{fullName(offer.student)}</p>
                  <p className="mb-0 mt-1 line-clamp-2 text-sm text-slate-700">{offer.description}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}