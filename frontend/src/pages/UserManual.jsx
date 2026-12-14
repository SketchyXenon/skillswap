import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, CircleHelp } from "lucide-react";
import { cardBox, muted } from "../components/ui.jsx";

const sections = [
  {
    id: "getting-started",
    title: "Getting started",
    intro: "Create an account with your CTU Danao details, then sign in to open your workspace.",
    steps: [
      "Choose Register and complete the account form. Keep your username and email up to date in Profile.",
      "Sign in with your username and password. Use Forgot password if you need to reset your password.",
      "Open Profile to review your details and add a short bio that helps other members understand what you can teach or want to learn.",
    ],
  },
  {
    id: "students",
    title: "For students and members",
    intro: "Share a skill, describe what you want to learn, and connect with a suitable exchange partner.",
    steps: [
      "Open Offers to add a skill you can teach. Choose the skill and level, describe what you can cover, and include your availability.",
      "Open Needs to post the skill you want to learn and describe your goals. Clear descriptions help recommendations find more relevant offers.",
      "Use Matches to review suggested offers and their similarity scores. Treat these as suggestions, then check the offer details and instructor profile.",
      "Send a Swap Request from an offer. Explain what you can exchange and wait for the other member to respond.",
      "When a request is accepted, coordinate the date, duration, and location. Review the scheduled exchange in Sessions.",
      "After the exchange, mark the session complete when available and leave an honest rating and comment. Your activity contributes to achievements and streaks.",
    ],
  },
  {
    id: "instructors",
    title: "For instructors",
    intro: "The instructor workspace helps you publish offers and manage requests and scheduled sessions.",
    steps: [
      "Open the instructor Dashboard to review your activity and shortcuts.",
      "Go to Skills to publish a skill offer. Set the level, description, and availability so learners can decide if it fits their needs.",
      "Open Requests to review incoming exchange requests. Check the member’s message and proposed exchange before accepting or declining.",
      "Use Sessions to review scheduled exchanges and update their status as the activity takes place.",
      "Use Profile to keep your account details and bio current.",
    ],
  },
  {
    id: "administrators",
    title: "For administrators",
    intro: "The Admin Workspace provides records and controls for maintaining the platform.",
    steps: [
      "Open Dashboard to review the administrative overview.",
      "Choose a section from the sidebar to manage Accounts, Programs, Skills, Offers, Learning needs, Reviews, Swap requests, Sessions, or Achievements.",
      "Use the section’s search and filters to find a record. Open Edit to update fields, then save the changes.",
      "Use status controls for activation changes and Delete only when a record should be removed. Review the confirmation dialog before committing an action.",
    ],
  },
  {
    id: "mobile",
    title: "Using SkillSwap on a phone",
    intro: "The workspaces adapt to smaller screens while keeping the same features available.",
    steps: [
      "Use the bottom navigation for the main pages. Open More to find additional sections, including instructor tools and your Profile.",
      "In the admin workspace, use the bottom navigation and More menu to reach administration sections. Records appear as cards on narrow screens.",
      "If a form or record list is long, scroll within the page and follow the on-screen labels. Dialogs may also scroll on smaller screens.",
    ],
  },
  {
    id: "safe-use",
    title: "Good practice and help",
    intro: "Keep exchanges clear, respectful, and safe for everyone involved.",
    steps: [
      "Write specific descriptions and agree on the learning goals before a session.",
      "Do not share your password or add sensitive personal information to public descriptions or request messages.",
      "Choose a safe meeting arrangement and confirm the schedule with the other participant.",
      "For account or access concerns, contact your SkillSwap administrator. See the Guidelines and Privacy Policy for more information.",
    ],
  },
];

export default function UserManual() {
  return (
    <main className="min-h-dvh bg-canvas px-[clamp(1rem,4vw,2rem)] py-[clamp(1.25rem,5vw,3rem)] text-ink">
      <div className="mx-auto w-full max-w-[1000px]">
        <Link
          to="/"
          className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium text-ink no-underline transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to SkillSwap
        </Link>

        <header className="mb-8 rounded-2xl bg-brand-deep p-[clamp(1.25rem,4vw,2.5rem)] text-white shadow-card-lg">
          <p className="mb-2 mt-0 flex items-center gap-2 text-sm font-semibold text-white/75">
            <BookOpen size={17} aria-hidden="true" /> SkillSwap · CTU Danao COT
          </p>
          <h1 className="m-0 text-[clamp(1.8rem,5vw,2.7rem)] leading-tight">User Manual</h1>
          <p className="mb-0 mt-3 max-w-[700px] leading-relaxed text-white/85">
            A practical guide to setting up your account, sharing skills, arranging exchanges, and using the student, instructor, and administrator workspaces.
          </p>
        </header>

        <nav aria-label="Manual contents" className={`${cardBox} mb-6 rounded-xl p-4 sm:p-5`}>
          <h2 className="mb-3 mt-0 text-base font-semibold">In this guide</h2>
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map(({ id, title }) => (
              <li key={id}>
                <a className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" href={`#${id}`}>
                  <ArrowRight size={14} aria-hidden="true" /> {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid gap-4">
          {sections.map(({ id, title, intro, steps }, index) => (
            <section id={id} className={`${cardBox} scroll-mt-5 rounded-xl p-[clamp(1rem,3vw,1.5rem)]`} key={id}>
              <p className="mb-1 mt-0 text-xs font-bold uppercase tracking-[0.12em] text-accent">Section {index + 1}</p>
              <h2 className="mb-2 mt-0 text-xl font-semibold">{title}</h2>
              <p className={`${muted} mb-4 mt-0 leading-relaxed`}>{intro}</p>
              <ol className="m-0 grid gap-3 pl-5 leading-relaxed marker:font-semibold marker:text-accent">
                {steps.map((step) => <li className="ps-1" key={step}>{step}</li>)}
              </ol>
            </section>
          ))}
        </div>

        <aside className="mt-6 flex items-start gap-3 rounded-xl border border-line bg-card p-4 text-sm text-ink shadow-card" aria-label="More help">
          <CircleHelp className="mt-0.5 shrink-0 text-accent" size={19} aria-hidden="true" />
          <p className="m-0 leading-relaxed">Need policy details? Read the <Link className="font-semibold text-accent-dark underline underline-offset-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" to="/terms">Guidelines</Link> and <Link className="font-semibold text-accent-dark underline underline-offset-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" to="/privacy">Privacy Policy</Link>.</p>
        </aside>

        <nav aria-label="Manual navigation" className="mt-6 flex flex-wrap gap-4 border-t border-line pt-5 text-sm">
          <Link to="/" className="font-medium text-accent">Return to SkillSwap</Link>
          <Link to="/login" className="font-medium text-accent">Sign in</Link>
          <Link to="/register" className="font-medium text-accent">Create account</Link>
        </nav>
      </div>
    </main>
  );
}
