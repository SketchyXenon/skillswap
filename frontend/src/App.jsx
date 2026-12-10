import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Bot, Cpu, DraftingCompass, Laptop, Moon, Sun } from 'lucide-react'
import { api, getToken, setToken } from './api.js'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Offers from './pages/Offers.jsx'
import Needs from './pages/Needs.jsx'
import Matches from './pages/Matches.jsx'
import Requests from './pages/Requests.jsx'
import Sessions from './pages/Sessions.jsx'
import Achievements from './pages/Achievements.jsx'
import Profile from './pages/Profile.jsx'

const iconText = { display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const ThemeContext = createContext(null)
export const useTheme = () => useContext(ThemeContext)

function ThemeProvider({ children }) {
    const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark')

    useEffect(() => {
        document.body.classList.toggle('dark-mode', darkMode)
        localStorage.setItem('theme', darkMode ? 'dark' : 'light')
    }, [darkMode])

    const toggleTheme = () => setDarkMode((prev) => !prev)
    return <ThemeContext.Provider value={{ darkMode, toggleTheme }}>{children}</ThemeContext.Provider>
}

function ThemeToggleButton({ floating = false }) {
    const { darkMode, toggleTheme } = useTheme()
    return (
        <button
            type="button"
            className={floating ? 'theme-toggle floating' : 'theme-toggle'}
            onClick={toggleTheme}
        >
            <span style={iconText}>
                {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                {darkMode ? 'Light' : 'Dark'}
            </span>
        </button>
    )
}

export function ConfirmModal({ open, title, description, confirmText = 'Confirm Action', onConfirm, onCancel }) {
    if (!open) return null
    return (
        <div className="modal-backdrop">
            <div className="modal-box">
                <h3>{title}</h3>
                <p className="muted">{description}</p>
                <div className="modal-actions">
                    <button type="button" className="btn-secondary" onClick={onCancel}>
                        Keep Item
                    </button>
                    <button type="button" className="danger" onClick={onConfirm}>
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    )
}
/*landing page na part*/
function Landing() {
    return (
        <div className="landing-wrap">
            <header className="landing-nav">
                <span className="brand">SkillSwap</span>
                <nav className="landing-nav-links">
                    <a href="#cot-programs">COT Programs</a>
                    <a href="#how-it-works">How It Works</a>
                    <a href="#about">About</a>
                </nav>
                <div className="landing-nav-actions">
                    <ThemeToggleButton />
                    <NavLink to="/login">
                        <button type="button" className="landing-btn-outline" style={{ padding: '0.4rem 0.9rem', fontSize: '0.88rem' }}>
                            Log In
                        </button>
                    </NavLink>
                    <NavLink to="/register">
                        <button type="button" className="landing-btn-primary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.88rem' }}>
                            Get Started
                        </button>
                    </NavLink>
                </div>
            </header>

            <section className="landing-hero">
                <div className="landing-hero-inner">
                    <span className="brand-badge">CEBU TECHNOLOGICAL UNIVERSITY - DANAO CAMPUS</span>
                    <h1>Teach your trade. Master another.</h1>
                    <p>
                        Connecting BIT Computer Technology, Electrical, Electronics, Drafting, Mechatronics, and IT students for thesis work, projects, and peer tutoring without paid tutors.
                    </p>
                    <div className="landing-cta">
                        <NavLink to="/register">
                            <button type="button" className="landing-btn-primary">Create Student Account</button>
                        </NavLink>
                        <NavLink to="/login">
                            <button type="button" className="landing-btn-outline">Log In to Dashboard</button>
                        </NavLink>
                    </div>

                    <div className="landing-skills-bar">
                        <span className="skill-pill" style={iconText}><DraftingCompass size={16} /> Drafting &amp; CAD</span>
                        <span className="skill-pill" style={iconText}><Cpu size={16} /> Electronics &amp; Sensor Wiring</span>
                        <span className="skill-pill" style={iconText}><Bot size={16} /> Mechatronics &amp; Electrical</span>
                        <span className="skill-pill" style={iconText}><Laptop size={16} /> BIT CompTech &amp; IT</span>
                    </div>
                </div>

                <div className="landing-mockup">
                    <div className="landing-mockup-bar">
                        <span>Cross-Program Skill Matching</span>
                        <span className="tag ok">AI Semantic Matching Ready</span>
                    </div>
                    <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                        Need CAD drawings for a Mechatronics thesis or sensor wiring for an IT project? Match directly with skilled peers across COT programs.
                    </p>
                </div>
            </section>

            <section id="cot-programs" className="landing-section">
                <h2>Supported CTU COT Programs</h2>
                <p className="muted">Exchange hands-on skills across all six College of Technology programs.</p>
                <div className="grid" style={{ textAlign: 'left', marginTop: '2rem' }}>
                    <div className="card">
                        <h3 style={iconText}><Laptop size={20} /> BIT Computer Technology &amp; IT</h3>
                        <p className="muted">Software development, web systems, troubleshooting, and database design.</p>
                    </div>
                    <div className="card">
                        <h3 style={iconText}><Bot size={20} /> Mechatronics &amp; Electrical</h3>
                        <p className="muted">Automation, microcontrollers, circuit layout, and industrial electrical systems.</p>
                    </div>
                    <div className="card">
                        <h3 style={iconText}><DraftingCompass size={20} /> Drafting &amp; Electronics</h3>
                        <p className="muted">2D/3D CAD technical drawings, PCB soldering, and sensor wiring for prototypes.</p>
                    </div>
                </div>
            </section>

            <div className="landing-section-alt">
                <section id="how-it-works" className="landing-section">
                    <h2>How SkillSwap Works</h2>
                    <p className="muted">Built for CTU COT students and instructors to collaborate across programs.</p>
                    <div className="grid" style={{ textAlign: 'left', marginTop: '2rem' }}>
                        <div className="card">
                            <span className="landing-step">1</span>
                            <h3>Post Skill Offers &amp; Needs</h3>
                            <p className="muted">Share your hands-on program skills and list the technical help you need for projects or thesis work.</p>
                        </div>
                        <div className="card">
                            <span className="landing-step">2</span>
                            <h3>AI-Powered Skill Matching</h3>
                            <p className="muted">Get smart partner recommendations using AI text embeddings and send swap requests in one click.</p>
                        </div>
                        <div className="card">
                            <span className="landing-step">3</span>
                            <h3>Schedule, Swap &amp; Rate</h3>
                            <p className="muted">Complete peer tutoring sessions, leave ratings and feedback, and earn verified achievements.</p>
                        </div>
                    </div>
                </section>
            </div>

            <section id="about" className="landing-section">
                <h2>About SkillSwap</h2>
                <p className="muted" style={{ maxWidth: '680px', margin: '0.5rem auto 0' }}>
                    Developed for CTU Danao College of Technology students and instructors to bridge cross-program skill gaps during thesis work, capstone projects, and laboratory training using AI semantic skill matching.
                </p>
            </section>

            <footer className="landing-footer">
                SkillSwap • CTU Danao College of Technology • © 2026
            </footer>
        </div>
    )
}



function NotFound() {
    return (
        <div className="error-page">
            <p className="error-code">404</p>
            <h2>Page Not Found</h2>
            <p className="muted">The page you are looking for does not exist or has been moved.</p>
            <NavLink to="/" style={{ marginTop: '1rem' }}>
                <button type="button">Back to Dashboard</button>
            </NavLink>
        </div>
    )
}

function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [ready, setReady] = useState(!getToken())

    useEffect(() => {
        if (!getToken()) return
        api('/auth/me/').then(setUser).catch(() => setToken(null)).finally(() => setReady(true))
    }, [])

    const login = async (username, password) => {
        const data = await api('/auth/token/', { method: 'POST', body: { username, password } })
        setToken(data.token)
        setUser(await api('/auth/me/'))
    }
    const register = async (form) => {
        const data = await api('/auth/register/', { method: 'POST', body: form })
        setToken(data.token)
        setUser(data.user)
    }
    const logout = () => { setToken(null); setUser(null) }

    return <AuthContext.Provider value={{ user, ready, login, register, logout }}>{children}</AuthContext.Provider>
}

function Navbar() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const links = [
        ['/', 'Dashboard'], ['/offers', 'Offers'], ['/needs', 'Needs'],
        ['/matches', 'Matches'], ['/requests', 'Swap Requests'], ['/sessions', 'Sessions'],
        ['/achievements', 'Achievements'], ['/profile', 'Profile'],
    ]
    return (
        <header className="nav">
            <span className="brand">SkillSwap</span>
            <nav>
                {links.map(([to, label]) => (
                    <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
                ))}
            </nav>
            <span className="nav-user">
                <ThemeToggleButton />
                {user?.username}
                <button onClick={() => { logout(); navigate('/login') }}>Log out</button>
            </span>
        </header>
    )
}

function HomeRoute() {
    const { ready, user } = useAuth()
    if (!ready) {
        return (
            <div className="global-loader-wrap">
                <div className="spinner" />
                <p className="muted">Loading...</p>
            </div>
        )
    }
    if (!user) return <Landing />
    return (
        <>
            <Navbar />
            <main className="page">
                <Dashboard />
            </main>
        </>
    )
}

function Protected({ children }) {
    const { ready, user } = useAuth()
    if (!ready) {
        return (
            <div className="global-loader-wrap">
                <div className="spinner" />
                <p className="muted">Loading...</p>
            </div>
        )
    }
    return user ? children : <Navigate to="/login" replace />
}

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <Routes>
                    <Route path="/" element={<HomeRoute />} />
                    <Route path="/welcome" element={<Landing />} />
                    <Route path="/login" element={<><ThemeToggleButton floating /><Login /></>} />
                    <Route path="/register" element={<><ThemeToggleButton floating /><Register /></>} />
                    <Route path="*" element={
                        <>
                            <Navbar />
                            <main className="page">
                                <Routes>
                                    <Route path="/offers" element={<Protected><Offers /></Protected>} />
                                    <Route path="/needs" element={<Protected><Needs /></Protected>} />
                                    <Route path="/matches" element={<Protected><Matches /></Protected>} />
                                    <Route path="/requests" element={<Protected><Requests /></Protected>} />
                                    <Route path="/sessions" element={<Protected><Sessions /></Protected>} />
                                    <Route path="/achievements" element={<Protected><Achievements /></Protected>} />
                                    <Route path="/profile" element={<Protected><Profile /></Protected>} />
                                    <Route path="*" element={<NotFound />} />
                                </Routes>
                            </main>
                        </>
                    } />
                </Routes>
            </AuthProvider>
        </ThemeProvider>
    )
}