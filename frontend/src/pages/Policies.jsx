import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cardBox, muted } from "../components/ui.jsx";

const terms = [
  {
    title: "Use SkillSwap for peer learning",
    body: "SkillSwap helps CTU Danao College of Technology students and instructors share skills, find learning partners, request exchanges, schedule sessions, and review completed sessions. Use the service for that purpose and provide accurate information about your skills and availability.",
  },
  {
    title: "Be respectful and keep exchanges safe",
    body: "Do not post abusive, discriminatory, deceptive, illegal, or unrelated content. Do not impersonate another person, misuse another member’s information, or use the app to send unwanted requests. Skill exchanges and meetings are arranged between members; choose a safe location, agree on the activity and schedule in advance, and do not share passwords or verification details.",
  },
  {
    title: "Understand what the app does not guarantee",
    body: "Recommendations are generated from the text in skill offers and needs. They are suggestions, not endorsements or checks of a person’s identity, qualifications, availability, or safety. SkillSwap does not supervise sessions, confirm attendance, or guarantee that an exchange will happen or meet your expectations.",
  },
  {
    title: "Exchanges and payments",
    body: "The app supports peer skill exchanges and does not process payments. Agree on the scope and expectations directly with the other member before a session. Do not use SkillSwap to offer paid tutoring as if it were an in-app service.",
  },
  {
    title: "Account access and service changes",
    body: "Keep your password private and use your own account. The project operators may restrict access to accounts or content that disrupts the service or violates these rules. Features, recommendations, and availability may change as the project is maintained.",
  },
];

const privacy = [
  {
    title: "Information you provide",
    body: "Registration collects your username, email address, CTU student ID, program, and optional year level and bio. You also provide skill offers and needs, descriptions, availability, swap-request messages, session times and locations, and reviews or ratings.",
  },
  {
    title: "What other members can see",
    body: "Skill listings and exchange activity identify their owner by username and student ID. Swap participants can see the request and session details needed to arrange an exchange, including its message, time, and location. Do not put private contact details or sensitive personal information in a bio, skill description, request message, or session location.",
  },
  {
    title: "How information is used",
    body: "The service uses account and profile information to operate your account; skill listings and needs to show offers and calculate recommendations; request and session details to coordinate exchanges; and completion and review data to display progress, streaks, achievements, and feedback.",
  },
  {
    title: "Matching and configured AI services",
    body: "Skill descriptions and needs are converted into text embeddings for matching. If the deployment is configured with an external embedding or AI provider, the relevant skill text or prompt is sent to that provider to return a vector or response. Without an external embedding provider, matching uses a local text vectorizer. Provider configuration is controlled by the operator of the deployment.",
  },
  {
    title: "Storage, access, and deletion requests",
    body: "Account and exchange records are stored by the operator of this SkillSwap deployment. The app currently has no self-service account deletion control and does not publish a fixed retention period. To request access help or removal, contact the project or deployment administrator through the channel where you received access. The app does not display a public support email address.",
  },
  {
    title: "Protect your information",
    body: "Use a unique password and share only information needed to arrange a skill exchange. SkillSwap is a project service, so do not treat it as a private messaging service or store confidential academic, financial, health, or identity documents in it.",
  },
];

function PolicyPage({ type }) {
  const isPrivacy = type === "privacy";
  const sections = isPrivacy ? privacy : terms;
  const title = isPrivacy ? "Privacy" : "Terms of Use";

  return (
    <main className="min-h-dvh bg-canvas px-[clamp(1rem,4vw,2rem)] py-[clamp(1.25rem,5vw,3rem)] text-ink">
      <div className="mx-auto w-full max-w-[900px]">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium text-ink no-underline transition-colors hover:border-accent hover:text-accent"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to SkillSwap
        </Link>

        <header className="mb-6">
          <p className="mb-1 mt-0 text-sm font-semibold text-accent">SkillSwap · CTU Danao COT</p>
          <h1 className="m-0">{title}</h1>
          <p className={`${muted} mb-0 mt-2 max-w-[680px]`}>
            {isPrivacy
              ? "What this app collects, how it is used for skill exchanges, and what information members can see."
              : "Rules for using SkillSwap to offer skills, find learning partners, and arrange peer exchanges."}
          </p>
        </header>

        <div className="grid gap-4">
          {sections.map(({ title: sectionTitle, body }, index) => (
            <section className={`${cardBox} rounded-xl p-[clamp(1rem,3vw,1.5rem)]`} key={sectionTitle}>
              <h2 className="mb-2 mt-0 text-lg font-semibold">{index + 1}. {sectionTitle}</h2>
              <p className={`${muted} mb-0 mt-0 leading-relaxed`}>{body}</p>
            </section>
          ))}
        </div>

        <nav aria-label="Related policies" className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5 text-sm">
          <Link to={isPrivacy ? "/terms" : "/privacy"} className="font-medium text-accent">
            {isPrivacy ? "Read Terms of Use" : "Read Privacy"}
          </Link>
          <Link to="/" className="font-medium text-accent">Return to SkillSwap</Link>
        </nav>
      </div>
    </main>
  );
}

export function TermsPage() {
  return <PolicyPage type="terms" />;
}

export function PrivacyPage() {
  return <PolicyPage type="privacy" />;
}
