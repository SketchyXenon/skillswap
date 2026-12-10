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
        <AuthProvider>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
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
                            </Routes>
                        </main>
                    </>
                } />
            </Routes>
        </AuthProvider>
    )
}
