import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowUp,
  Bot,
  Cpu,
  DraftingCompass,
  Laptop,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { api, getToken, setToken } from "./api.js";
import {
  btn,
  btnDanger,
  btnPrimary,
  btnSecondary,
  cardBox,
  grid,
  muted,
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
import InstructorWorkspace from "./workspaces/instructor/InstructorWorkspace.jsx";
import InstructorRegister from "./workspaces/instructor/instructorRegister.jsx";
import InstructorRequests from "./workspaces/instructor/InstructorRequests.jsx";
import InstructorSessions from "./workspaces/instructor/InstructorSessions.jsx";
import InstructorSkills from "./workspaces/instructor/InstructorSkills.jsx";
import AdminWorkspace from "./workspaces/administrator/AdminWorkspace.jsx";
import { PrivacyPage, TermsPage } from "./pages/Policies.jsx";
import Sidebar from "./components/Sidebar.jsx";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-brand-deep px-[clamp(1.25rem,5vw,3rem)] py-4 text-white max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:gap-3 max-lg:px-4 max-lg:py-3">
        <img
          src="/brand/skillswap-logo.svg"
          alt="SkillSwap"
          className="h-10 w-auto text-white max-sm:h-9"
        />
        <nav
          aria-label="Landing page"
          className="hidden flex-wrap justify-center gap-6 lg:flex"
        >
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
        <div className="hidden flex-wrap items-center justify-center gap-[0.65rem] lg:flex">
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
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center justify-self-end rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:hidden"
          aria-label={
            mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-mobile-menu"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? (
            <X size={21} aria-hidden="true" />
          ) : (
            <Menu size={21} aria-hidden="true" />
          )}
        </button>
        {mobileMenuOpen && (
          <div
            id="landing-mobile-menu"
            className="col-span-2 flex flex-col gap-4 border-t border-white/15 pt-4 lg:hidden"
          >
            <nav aria-label="Landing page" className="grid gap-1">
              {[
                ["#cot-programs", "COT Programs"],
                ["#how-it-works", "How It Works"],
                ["#about", "About"],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={closeMobileMenu}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/85 no-underline hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {label}
                </a>
              ))}
            </nav>
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <ThemeToggleButton />
              <NavLink to="/login" onClick={closeMobileMenu}>
                <button
                  type="button"
                  className={`${landingBtn("border-white/30 bg-white/10")} ${landingNavSize}`}
                >
                  Log In
                </button>
              </NavLink>
              <NavLink to="/register" onClick={closeMobileMenu}>
                <button
                  type="button"
                  className={`${landingBtn("border-accent bg-accent")} ${landingNavSize}`}
                >
                  Get Started
                </button>
              </NavLink>
            </div>
          </div>
        )}
      </header>

      <section className="overflow-hidden bg-brand-deep px-[clamp(1rem,4vw,1.5rem)] pt-[clamp(2.5rem,7vw,5rem)] text-center text-white">
        <div className="mx-auto max-w-[720px]">
          <p className="mb-5 mt-0 text-sm font-medium tracking-wide text-sky-200">
            CTU Danao College of Technology
          </p>
          <h1 className="my-3 text-[clamp(1.75rem,6vw,3.2rem)] leading-[1.12] uppercase tracking-[0.02em] text-white">
            Teach your trade. Master another.
          </h1>
          <p className="mx-auto mt-0 mb-8 max-w-[600px] text-[clamp(0.95rem,2.2vw,1.15rem)] text-white/[0.88]">
            Connect with COT peers to exchange practical skills, from CAD and
            electronics to mechatronics, electrical systems, and IT.
          </p>
          <div className="mb-10 flex flex-wrap justify-center gap-3 max-sm:flex-col max-sm:items-stretch">
            <NavLink to="/register" className="max-sm:w-full sm:w-auto">
              <button
                type="button"
                className={`${landingBtn("border-accent bg-accent")} ${landingHeroSize} w-full sm:w-auto`}
              >
                Create Student Account
              </button>
            </NavLink>
            <NavLink to="/login" className="max-sm:w-full sm:w-auto">
              <button
                type="button"
                className={`${landingBtn("border-white/30 bg-white/10")} ${landingHeroSize} w-full sm:w-auto`}
              >
                Log In to Dashboard
              </button>
            </NavLink>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[620px] rounded-t-[14px] border border-b-0 border-white/20 bg-card px-5 py-4 text-left text-ink shadow-mockup max-sm:px-4 max-sm:py-[0.85rem]">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3 text-[0.9rem] font-bold">
            <span>Cross-Program Skill Matching</span>
          </div>
          <p className={`${muted} m-0 text-[0.9rem]`}>
            Need CAD drawings for a Mechatronics thesis or sensor wiring for an
            IT project? Match directly with skilled peers across COT programs.
          </p>
        </div>
      </section>

      <section
        id="cot-programs"
        className="mx-auto w-full max-w-[1080px] px-[clamp(1rem,4vw,1.5rem)] py-[clamp(2.5rem,7vw,3.5rem)] text-center"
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
          className="mx-auto w-full max-w-[1080px] px-[clamp(1rem,4vw,1.5rem)] py-[clamp(2.5rem,7vw,3.5rem)] text-center"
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
        className="mx-auto w-full max-w-[1080px] px-[clamp(1rem,4vw,1.5rem)] py-[clamp(2.5rem,7vw,3.5rem)] text-center"
      >
        <h2>About SkillSwap</h2>
        <p className={`${muted} mx-auto mt-2 max-w-[680px]`}>
          Developed for CTU Danao College of Technology students and instructors
          to bridge cross-program skill gaps during thesis work, capstone
          projects, and laboratory training using AI semantic skill matching.
        </p>
      </section>

      <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line px-4 py-6 text-center text-[clamp(0.78rem,2vw,0.9rem)] text-muted">
        <span>SkillSwap • CTU Danao College of Technology • © 2026</span>
        <nav aria-label="Legal" className="flex gap-4">
          <NavLink to="/terms" className="text-muted hover:text-accent">
            Terms
          </NavLink>
          <NavLink to="/privacy" className="text-muted hover:text-accent">
            Privacy
          </NavLink>
        </nav>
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
    try {
      setUser(await api("/auth/me/"));
    } catch (error) {
      setToken(null);
      setUser(null);
      throw error;
    }
  };
  const register = async (form) => {
    await api("/auth/register/", { method: "POST", body: form });
  };
  const logout = async () => {
    try {
      await api("/auth/logout/", { method: "POST" });
    } catch {
      // Clear this browser's session even if the server cannot be reached.
    } finally {
      setToken(null);
      setUser(null);
    }
  };
  const updateUser = async (profile) => {
    const updatedUser = await api("/auth/me/", {
      method: "PATCH",
      body: profile,
      confirmed: true,
    });
    setUser(updatedUser);
    return updatedUser;
  };

  return (
    <AuthContext.Provider
      value={{ user, ready, login, register, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}
function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        user={user}
        footer={
          <div className="flex w-full flex-col gap-3 border-t border-white/15 pt-4">
            <NavLink
              to="/profile"
              title="View your profile"
              className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-2 text-white no-underline hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-accent-ink"
              >
                {user?.username?.[0]?.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {user?.username}
                </span>
                <span className="block truncate text-xs text-slate-300">
                  {user?.role?.toLowerCase()}
                </span>
              </span>
            </NavLink>
            <button
              type="button"
              className={`${btnPrimary} w-full`}
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
            >
              Log out
            </button>
          </div>
        }
      />
      <main className={`${page} min-w-0 flex-1`}>
        <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
          <ThemeToggleButton />
        </div>
        {children ?? <Outlet />}
      </main>
    </div>
  );
}

function HomeRoute() {
  const { ready, user } = useAuth();
  if (!ready) return <GlobalLoader />;
  if (!user) return <Landing />;
  if (user.role === "INSTRUCTOR") return <Navigate to="/instructor" replace />;
  if (user.role === "ADMIN") return <Navigate to="/admin" replace />;
  return (
    <Layout>
      <Dashboard user={user} />
    </Layout>
  );
}

function Protected({ children }) {
  const { ready, user } = useAuth();
  if (!ready) return <GlobalLoader />;
  return user ? children : <Navigate to="/login" replace />;
}

function GlobalLoader() {
  return (
    <main
      className="fixed inset-0 z-[3000] flex min-h-dvh items-center justify-center bg-canvas/95 text-ink backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-label="Loading SkillSwap"
    >
      <div className="flex items-center gap-3 rounded-xl border border-line bg-card px-5 py-4 shadow-card">
        <span
          className="size-6 animate-loader rounded-full border-2 border-line border-t-accent"
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-ink">
          Loading your workspace
        </span>
      </div>
    </main>
  );
}

function RouteTransitionBuffer() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return undefined;
    setVisible(true);
    const timeout = window.setTimeout(() => setVisible(false), 500);
    return () => window.clearTimeout(timeout);
  }, [location.pathname, location.search]);

  if (!visible) return null;
  return (
    <div
      className="route-buffer"
      role="status"
      aria-label="Loading page"
      aria-live="polite"
    >
      <span className="sr-only">Loading page...</span>
    </div>
  );
}

function RoleProtected({ role, children }) {
  const { user } = useAuth();
  if (user?.role !== role) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-line bg-card p-6">
        <h1>Workspace unavailable</h1>
        <p className={muted}>
          Your account does not have access to this workspace.
        </p>
        <NavLink to="/" className="font-semibold text-accent">
          Return to dashboard
        </NavLink>
      </section>
    );
  }
  return children;
}

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 320);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      aria-label="Back to top"
      title="Back to top"
      onClick={scrollToTop}
      className="fixed right-5 bottom-5 z-[1500] flex size-12 items-center justify-center rounded-full border border-white/20 bg-accent text-accent-ink shadow-float transition duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:right-4 max-sm:bottom-4"
    >
      <ArrowUp size={20} aria-hidden="true" />
    </button>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <>
          <RouteTransitionBuffer />
          <Routes>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/welcome" element={<Landing />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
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
              path="/register/instructor"
              element={
                <>
                  <ThemeToggleButton floating />
                  <main className={page}>
              <InstructorRegister />
                  </main>
                </>
              }
            />
            <Route
              element={
                <Protected>
                  <Layout />
                </Protected>
              }
            >
              <Route path="/offers" element={<Offers />} />
              <Route path="/needs" element={<Needs />} />
              <Route path="/matches" element={<Matches />} />
              <Route path="/requests" element={<Requests />} />
              <Route path="/sessions" element={<Sessions />} />
              <Route path="/achievements" element={<Achievements />} />
              <Route path="/profile" element={<Profile />} />
              <Route
                path="/instructor"
                element={
                  <RoleProtected role="INSTRUCTOR">
                    <InstructorWorkspace />
                  </RoleProtected>
                }
              />
              <Route 
                path="/instructor/requests" 
                element={
                  <RoleProtected role="INSTRUCTOR">
                    <InstructorRequests />
                  </RoleProtected>} />
              <Route 
                path="/instructor/sessions" 
                element={<RoleProtected role="INSTRUCTOR">
                  <InstructorSessions />
                </RoleProtected>} />
              <Route 
                path="/instructor/skills" 
                element={<RoleProtected role="INSTRUCTOR">
                  <InstructorSkills /></RoleProtected>} />
              <Route
                path="/admin"
                element={
                  <RoleProtected role="ADMIN">
                    <AdminWorkspace />
                  </RoleProtected>
                }
              />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          <BackToTop />
        </>
      </AuthProvider>
    </ThemeProvider>
  );
}
