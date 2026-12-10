import { createContext, useContext, useEffect, useState } from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { Bot, Cpu, DraftingCompass, Laptop, Moon, Sun } from "lucide-react";
import { api, getToken, setToken } from "./api.js";
import {
  btn,
  btnDanger,
  btnPrimary,
  btnSecondary,
  brandBadge,
  cardBox,
  grid,
  muted,
  tagOk,
} from "./components/ui.jsx";

// Class strings shared within this file.
const page = "mx-auto max-w-[1080px] p-[clamp(1rem,4vw,2rem)]";
const themeToggle =
  "inline-flex w-auto items-center gap-[0.35rem] rounded-full border border-line bg-card px-[0.85rem] py-[0.35rem] text-[0.85rem] font-semibold text-ink";
const landingBtn = (tone) =>
  `${btn} rounded-[10px] font-semibold text-white hover:border-accent-dark hover:bg-accent-dark ${tone}`;
const landingNavSize =
  "px-[0.65rem] py-[0.35rem] text-[0.78rem] sm:px-[0.9rem] sm:py-[0.4rem] sm:text-[0.88rem]";
const landingHeroSize = "px-[1.4rem] py-[0.7rem] text-[0.98rem]";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Offers from "./pages/Offers.jsx";
import Needs from "./pages/Needs.jsx";
import Matches from "./pages/Matches.jsx";
import Requests from "./pages/Requests.jsx";
import Sessions from "./pages/Sessions.jsx";
import Achievements from "./pages/Achievements.jsx";
import Profile from "./pages/Profile.jsx";

const iconText = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45rem",
};

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("theme") === "dark",
  );

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleTheme = () => setDarkMode((prev) => !prev);
  return (
    <ThemeContext.Provider value={{ darkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

function ThemeToggleButton({ floating = false }) {
  const { darkMode, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className={
        floating
          ? `${themeToggle} fixed top-5 right-5 z-[1000] shadow-float`
          : themeToggle
      }
      onClick={toggleTheme}
    >
      <span style={iconText}>
        {darkMode ? <Sun size={16} /> : <Moon size={16} />}
        {darkMode ? "Light" : "Dark"}
      </span>
    </button>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmText = "Confirm Action",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-[#061826]/55 p-4 backdrop-blur-[2px] animate-modal-fade">
      <div className="w-full max-w-[420px] rounded-[14px] border border-line bg-card p-6 text-ink shadow-[0_20px_45px_rgba(0,0,0,0.3)]">
        <h3>{title}</h3>
        <p className={muted}>{description}</p>
        <div className="modal-actions">
          <button type="button" className={btnSecondary} onClick={onCancel}>
            Keep Item
          </button>
          <button type="button" className={btnDanger} onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
/*landing page na part*/
function Landing() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-brand-deep px-[clamp(1.25rem,5vw,3rem)] py-4 text-white max-sm:px-4 max-sm:py-3">
        <span className="text-[clamp(1.1rem,3vw,1.4rem)] font-bold text-white">
          SkillSwap
        </span>
        <nav className="flex gap-6 max-sm:hidden">
          <a
            className="text-[0.95rem] text-white/80 no-underline hover:text-white"
            href="#cot-programs"
          >
            COT Programs
          </a>
          <a
            className="text-[0.95rem] text-white/80 no-underline hover:text-white"
            href="#how-it-works"
          >
            How It Works
          </a>
          <a
            className="text-[0.95rem] text-white/80 no-underline hover:text-white"
            href="#about"
          >
            About
          </a>
        </nav>
        <div className="flex items-center gap-[0.65rem] max-sm:gap-[0.4rem]">
          <ThemeToggleButton />
          <NavLink to="/login">
            <button
              type="button"
              className={`${landingBtn("border-white/30 bg-white/10")} ${landingNavSize}`}
            >
              Log In
            </button>
          </NavLink>
          <NavLink to="/register">
            <button
              type="button"
              className={`${landingBtn("border-accent bg-accent")} ${landingNavSize}`}
            >
              Get Started
            </button>
          </NavLink>
        </div>
      </header>

      <section className="overflow-hidden bg-brand-deep px-6 pt-[clamp(3rem,7vw,5rem)] text-center text-white max-sm:px-4 max-sm:pt-9">
        <div className="mx-auto max-w-[720px]">
          <span
            className={`${brandBadge} max-sm:px-3 max-sm:py-[0.3rem] max-sm:text-[0.7rem] max-sm:leading-[1.35]`}
          >
            CEBU TECHNOLOGICAL UNIVERSITY - DANAO CAMPUS
          </span>
          <h1 className="my-3 text-[clamp(2rem,5vw,3.2rem)] leading-[1.15] uppercase tracking-[0.02em] text-white max-sm:text-[1.65rem] max-sm:leading-[1.25]">
            Teach your trade. Master another.
          </h1>
          <p className="mx-auto mt-0 mb-8 max-w-[600px] text-[clamp(1rem,2.2vw,1.15rem)] text-white/[0.88] max-sm:mb-6 max-sm:text-[0.92rem]">
            Connecting BIT Computer Technology, Electrical, Electronics,
            Drafting, Mechatronics, and IT students for thesis work, projects,
            and peer tutoring without paid tutors.
          </p>
          <div className="mb-10 flex flex-wrap justify-center gap-[0.85rem] max-sm:flex-col max-sm:items-stretch [&>a]:max-sm:w-full [&>button]:max-sm:w-full">
            <NavLink to="/register">
              <button
                type="button"
                className={`${landingBtn("border-accent bg-accent")} ${landingHeroSize}`}
              >
                Create Student Account
              </button>
            </NavLink>
            <NavLink to="/login">
              <button
                type="button"
                className={`${landingBtn("border-white/30 bg-white/10")} ${landingHeroSize}`}
              >
                Log In to Dashboard
              </button>
            </NavLink>
          </div>

          <div className="mb-6 flex flex-wrap justify-center gap-2">
            <span className="rounded-full border border-white/20 bg-white/10 px-[0.72rem] py-[0.28rem] text-[0.78rem] font-medium text-[#e0f2fe] max-sm:px-[0.6rem] max-sm:py-1 max-sm:text-[0.72rem]">
              {" "}
              Drafting &amp; CAD
            </span>
            <span className="rounded-full border border-white/20 bg-white/10 px-[0.72rem] py-[0.28rem] text-[0.78rem] font-medium text-[#e0f2fe] max-sm:px-[0.6rem] max-sm:py-1 max-sm:text-[0.72rem]">
              {" "}
              Electronics &amp; Sensor Wiring
            </span>
            <span className="rounded-full border border-white/20 bg-white/10 px-[0.72rem] py-[0.28rem] text-[0.78rem] font-medium text-[#e0f2fe] max-sm:px-[0.6rem] max-sm:py-1 max-sm:text-[0.72rem]">
              {" "}
              Mechatronics &amp; Electrical
            </span>
            <span className="rounded-full border border-white/20 bg-white/10 px-[0.72rem] py-[0.28rem] text-[0.78rem] font-medium text-[#e0f2fe] max-sm:px-[0.6rem] max-sm:py-1 max-sm:text-[0.72rem]">
              {" "}
              BIT CompTech &amp; IT
            </span>
          </div>
        </div>

        <div className="mx-auto max-w-[620px] rounded-t-[14px] border border-b-0 border-white/20 bg-card px-5 py-4 text-left text-ink shadow-mockup max-sm:px-4 max-sm:py-[0.85rem]">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3 text-[0.9rem] font-bold">
            <span>Cross-Program Skill Matching</span>
            <span className={tagOk}>AI Semantic Matching Ready</span>
          </div>
          <p className={`${muted} m-0 text-[0.9rem]`}>
            Need CAD drawings for a Mechatronics thesis or sensor wiring for an
            IT project? Match directly with skilled peers across COT programs.
          </p>
        </div>
      </section>

      <section
        id="cot-programs"
        className="mx-auto w-full max-w-[1080px] px-6 py-14 text-center max-sm:px-4 max-sm:py-9"
      >
        <h2>Supported CTU COT Programs</h2>
        <p className={muted}>
          Exchange hands-on skills across all six College of Technology
          programs.
        </p>
        <div className={`${grid} mt-8 text-left`}>
          <div className={cardBox}>
            <h3> BIT Computer Technology &amp; IT</h3>
            <p className={muted}>
              Software development, web systems, troubleshooting, and database
              design.
            </p>
          </div>
          <div className={cardBox}>
            <h3> Mechatronics &amp; Electrical</h3>
            <p className={muted}>
              Automation, microcontrollers, circuit layout, and industrial
              electrical systems.
            </p>
          </div>
          <div className={cardBox}>
            <h3> Drafting &amp; Electronics</h3>
            <p className={muted}>
              2D/3D CAD technical drawings, PCB soldering, and sensor wiring for
              prototypes.
            </p>
          </div>
        </div>
      </section>

      <div className="border-y border-line bg-card">
        <section
          id="how-it-works"
          className="mx-auto w-full max-w-[1080px] px-6 py-14 text-center max-sm:px-4 max-sm:py-9"
        >
          <h2>How SkillSwap Works</h2>
          <p className={muted}>
            Built for CTU COT students and instructors to collaborate across
            programs.
          </p>
          <div className={`${grid} mt-8 text-left`}>
            <div className={cardBox}>
              <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-accent font-bold text-accent-ink">
                1
              </span>
              <h3>Post Skill Offers &amp; Needs</h3>
              <p className={muted}>
                Share your hands-on program skills and list the technical help
                you need for projects or thesis work.
              </p>
            </div>
            <div className={cardBox}>
              <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-accent font-bold text-accent-ink">
                2
              </span>
              <h3>AI-Powered Skill Matching</h3>
              <p className={muted}>
                Get smart partner recommendations using AI text embeddings and
                send swap requests in one click.
              </p>
            </div>
            <div className={cardBox}>
              <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-accent font-bold text-accent-ink">
                3
              </span>
              <h3>Schedule, Swap &amp; Rate</h3>
              <p className={muted}>
                Complete peer tutoring sessions, leave ratings and feedback, and
                earn verified achievements.
              </p>
            </div>
          </div>
        </section>
      </div>

      <section
        id="about"
        className="mx-auto w-full max-w-[1080px] px-6 py-14 text-center max-sm:px-4 max-sm:py-9"
      >
        <h2>About SkillSwap</h2>
        <p className={`${muted} mx-auto mt-2 max-w-[680px]`}>
          Developed for CTU Danao College of Technology students and instructors
          to bridge cross-program skill gaps during thesis work, capstone
          projects, and laboratory training using AI semantic skill matching.
        </p>
      </section>

      <footer className="mt-auto border-t border-line p-6 text-center text-[0.9rem] text-muted">
        SkillSwap • CTU Danao College of Technology • © 2026
      </footer>
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-8 text-center">
      <p className="m-0 text-[4.5rem] font-extrabold text-accent">404</p>
      <h2>Page Not Found</h2>
      <p className={muted}>
        The page you are looking for does not exist or has been moved.
      </p>
      <NavLink to="/" className="mt-4">
        <button className={btnPrimary} type="button">
          Back to Dashboard
        </button>
      </NavLink>
    </div>
  );
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me/")
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const login = async (username, password) => {
    const data = await api("/auth/token/", {
      method: "POST",
      body: { username, password },
    });
    setToken(data.token);
    setUser(await api("/auth/me/"));
  };
  const register = async (form) => {
    const data = await api("/auth/register/", { method: "POST", body: form });
    setToken(data.token);
    setUser(data.user);
  };
  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = [
    ["/", "Dashboard"],
    ["/offers", "Offers"],
    ["/needs", "Needs"],
    ["/matches", "Matches"],
    ["/requests", "Swap Requests"],
    ["/sessions", "Sessions"],
    ["/achievements", "Achievements"],
    ["/profile", "Profile"],
  ];
  return (
    <header className="flex flex-wrap items-center gap-[clamp(0.5rem,2vw,1.5rem)] bg-brand-deep px-[clamp(1rem,4vw,2rem)] py-3">
      <span className="text-[clamp(1.1rem,3vw,1.4rem)] font-bold text-white">
        SkillSwap
      </span>
      <nav className="flex flex-wrap gap-[clamp(0.25rem,1.5vw,1rem)]">
        {links.map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className="px-[0.4rem] py-1 text-white/80 no-underline [&.active]:font-semibold [&.active]:text-white"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <span className="ml-auto flex items-center gap-2 text-white/80 max-sm:ml-0 max-sm:w-full max-sm:justify-end">
        <ThemeToggleButton />
        {user?.username}
        <button
          className={btnPrimary}
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          Log out
        </button>
      </span>
    </header>
  );
}

function HomeRoute() {
  const { ready, user } = useAuth();
  if (!ready) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-4 py-12">
        <div className="size-[38px] rounded-full border-4 border-line border-t-accent animate-loader" />
        <p className={muted}>Loading...</p>
      </div>
    );
  }
  if (!user) return <Landing />;
  return (
    <>
      <Navbar />
      <main className={page}>
        <Dashboard />
      </main>
    </>
  );
}

function Protected({ children }) {
  const { ready, user } = useAuth();
  if (!ready) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-4 py-12">
        <div className="size-[38px] rounded-full border-4 border-line border-t-accent animate-loader" />
        <p className={muted}>Loading...</p>
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/welcome" element={<Landing />} />
          <Route
            path="/login"
            element={
              <>
                <ThemeToggleButton floating />
                <Login />
              </>
            }
          />
          <Route
            path="/register"
            element={
              <>
                <ThemeToggleButton floating />
                <Register />
              </>
            }
          />
          <Route
            path="*"
            element={
              <>
                <Navbar />
                <main className={page}>
                  <Routes>
                    <Route
                      path="/offers"
                      element={
                        <Protected>
                          <Offers />
                        </Protected>
                      }
                    />
                    <Route
                      path="/needs"
                      element={
                        <Protected>
                          <Needs />
                        </Protected>
                      }
                    />
                    <Route
                      path="/matches"
                      element={
                        <Protected>
                          <Matches />
                        </Protected>
                      }
                    />
                    <Route
                      path="/requests"
                      element={
                        <Protected>
                          <Requests />
                        </Protected>
                      }
                    />
                    <Route
                      path="/sessions"
                      element={
                        <Protected>
                          <Sessions />
                        </Protected>
                      }
                    />
                    <Route
                      path="/achievements"
                      element={
                        <Protected>
                          <Achievements />
                        </Protected>
                      }
                    />
                    <Route
                      path="/profile"
                      element={
                        <Protected>
                          <Profile />
                        </Protected>
                      }
                    />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </main>
              </>
            }
          />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
}
