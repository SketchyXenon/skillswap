import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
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
            {darkMode ? '☀️ Light' : '🌙 Dark'}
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
                    <Route path="/login" element={<><ThemeToggleButton floating /><Login /></>} />
                    <Route path="/register" element={<><ThemeToggleButton floating /><Register /></>} />
                    <Route path="*" element={
                        <>
                            <Navbar />
                            <main className="page">
                                <Routes>
                                    <Route path="/" element={<Protected><Dashboard /></Protected>} />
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
