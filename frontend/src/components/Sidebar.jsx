import { NavLink, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import {
  House, HandHelping, Search, Sparkles, ArrowLeftRight, Calendar,
  Trophy, UserRound, UsersRound, BookOpen, Layers3, MoreHorizontal,
  MessageSquareText, Star, CalendarClock, Award, LogOut, LayoutDashboard,
} from 'lucide-react'

const appNav = [
  { to: '/', label: 'Dashboard', Icon: House },
  { to: '/offers', label: 'Offers', Icon: HandHelping },
  { to: '/needs', label: 'Needs', Icon: Search },
  { to: '/matches', label: 'Matches', Icon: Sparkles },
  { to: '/requests', label: 'Requests', Icon: ArrowLeftRight },
  { to: '/sessions', label: 'Sessions', Icon: Calendar },
  { to: '/achievements', label: 'Achievements', Icon: Trophy },
  { to: '/profile', label: 'Profile', Icon: UserRound },
]

// Instructors share this sidebar but only see the tools they can use:
// no Offers, Needs, Matches or Achievements.
const instructorNav = [
  { to: '/instructor', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/instructor/requests', label: 'Requests', Icon: ArrowLeftRight },
  { to: '/instructor/sessions', label: 'Sessions', Icon: Calendar },
  { to: '/instructor/skills', label: 'Skills', Icon: BookOpen },
  { to: '/profile', label: 'Profile', Icon: UserRound },
]

const adminNav = [
  { section: 'users', label: 'Accounts', Icon: UsersRound },
  { section: 'programs', label: 'Programs', Icon: BookOpen },
  { section: 'skills', label: 'Skills', Icon: Layers3 },
  { section: 'offers', label: 'Offers', Icon: HandHelping },
  { section: 'needs', label: 'Learning needs', Icon: Search },
  { section: 'reviews', label: 'Reviews', Icon: Star },
  { section: 'swap-requests', label: 'Swap requests', Icon: MessageSquareText },
  { section: 'sessions', label: 'Sessions', Icon: CalendarClock },
  { section: 'achievements', label: 'Achievements', Icon: Award },
]

const linkBase = 'group flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white max-sm:justify-center max-sm:px-2'

function activeClasses(active) {
  return active
    ? `${linkBase} bg-white text-[#061826] shadow-sm`
    : `${linkBase} text-slate-300 hover:bg-white/10 hover:text-white`
}

export default function Sidebar({ user, onLogout }) {
  const location = useLocation()
  const isAdmin = user?.role === 'ADMIN'
  const selectedSection = new URLSearchParams(location.search).get('section')
  const currentAdminSection = adminNav.some(({ section }) => section === selectedSection)
    ? selectedSection
    : 'users'
  const initials = user?.username?.trim()?.slice(0, 1)?.toUpperCase() || 'U'
  const appItems = user?.role === 'INSTRUCTOR' ? instructorNav : appNav
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef(null)
  const moreTriggerRef = useRef(null)
  const adminMobileNav = [{ section: 'overview', label: 'Dashboard', Icon: House }, ...adminNav.slice(0, 3)]
  const primaryMobileItems = isAdmin ? adminMobileNav : appItems.slice(0, 4)
  const moreItems = isAdmin ? adminNav.slice(3) : appItems.slice(4)

  useEffect(() => {
    setMoreOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!moreOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMoreOpen(false)
        moreTriggerRef.current?.focus()
      }
    }
    const closeOutside = (event) => {
      if (!moreRef.current?.contains(event.target)) setMoreOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [moreOpen])

  const moreActive = isAdmin
    ? moreItems.some(({ section }) => selectedSection === section)
    : moreItems.some(({ to }) => location.pathname === to)

  const activateMore = () => {
    setMoreOpen(true)
    requestAnimationFrame(() => {
      moreRef.current?.querySelector('.mobile-more__link')?.focus()
    })
  }

  return (
    <>
    <aside className="app-sidebar sticky top-0 flex h-dvh w-60 shrink-0 flex-col gap-3 overflow-hidden bg-brand-deep px-3 py-4 text-white max-sm:w-20 max-sm:px-2">
      <NavLink to={isAdmin ? '/admin?section=overview' : '/'} aria-label={isAdmin ? 'SkillSwap admin dashboard' : 'SkillSwap home'} className="mb-1 flex min-h-10 items-center px-1 no-underline">
        <img src="/brand/skillswap-logo.svg" alt="" className="h-9 w-full object-contain object-left max-sm:hidden" />
        <img src="/brand/skillswap-mark.svg" alt="" className="hidden size-9 max-sm:block" />
      </NavLink>

      <nav aria-label={isAdmin ? 'Administration navigation' : 'Main navigation'} className="min-h-0 flex-1 overflow-y-auto">
        {isAdmin ? <>
          <p className="mb-2 mt-1 px-3 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-400 max-sm:sr-only">Workspace</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            <li>
              <NavLink to="/admin?section=overview" title="Dashboard" aria-label="Dashboard" className={({ isActive }) => activeClasses(isActive && !selectedSection || isActive && selectedSection === 'overview')}>
                <House size={18} aria-hidden="true" /><span className="max-sm:hidden">Dashboard</span>
              </NavLink>
            </li>
          </ul>
          <p className="mb-2 mt-5 px-3 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-400 max-sm:sr-only">Admin tools</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {adminNav.map(({ section, label, Icon }) => {
              const active = location.pathname === '/admin' && currentAdminSection === section
              return <li key={section}>
                <NavLink
                  to={`/admin?section=${section}`}
                  title={label}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={activeClasses(active)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span className="truncate max-sm:hidden">{label}</span>
                </NavLink>
              </li>
            })}
          </ul>
        </> : <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {appItems.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink to={to} end title={label} aria-label={label} className={({ isActive }) => activeClasses(isActive)}>
                <Icon size={18} aria-hidden="true" /><span className="max-sm:hidden">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>}
      </nav>

      <div className="border-t border-white/15 pt-3">
        <div className="mb-3 flex min-w-0 items-center gap-2.5 rounded-xl bg-white/10 p-2.5 max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-1.5" title={user?.username || 'Signed in'}>
          {user?.avatar_url ? <img src={user.avatar_url} alt="" className="size-9 shrink-0 rounded-full object-cover ring-2 ring-white/30" /> : (
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-ink ring-2 ring-white/30">{initials}</span>
          )}
          <span className="min-w-0 max-sm:w-full">
            <span className="block truncate text-sm font-semibold text-white max-sm:whitespace-normal max-sm:break-all max-sm:text-center max-sm:text-[0.6rem] max-sm:leading-tight">{user?.username || 'Account'}</span>
            <span className="mt-0.5 block text-[0.68rem] font-medium capitalize text-slate-300 max-sm:hidden">{user?.role?.toLowerCase() || 'member'}</span>
          </span>
        </div>
        <button type="button" onClick={onLogout} title="Log out" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <LogOut size={17} aria-hidden="true" /><span className="max-sm:hidden">Log out</span>
        </button>
      </div>
    </aside>
    <nav className="mobile-primary-nav" aria-label={isAdmin ? 'Administration navigation' : 'Main navigation'}>
      {primaryMobileItems.map(({ to, section, label, Icon }) => (
        <NavLink key={isAdmin ? section : to} to={isAdmin ? `/admin?section=${section}` : to} end title={label} aria-label={label} className={({ isActive }) => `mobile-primary-nav__item${isAdmin ? (currentAdminSection === section ? ' is-active' : '') : (isActive || (to === '/instructor' && location.pathname.startsWith('/instructor')) ? ' is-active' : '')}`}>
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
      <div className="mobile-more" ref={moreRef}>
        {moreOpen && <div id="mobile-more-menu" className="mobile-more__menu" aria-label="More pages">
          {moreItems.map(({ to, section, label, Icon }) => (
            <NavLink key={isAdmin ? section : to} to={isAdmin ? `/admin?section=${section}` : to} end className={({ isActive }) => `mobile-more__link${isAdmin ? (selectedSection === section ? ' is-active' : '') : (isActive || (to === '/instructor/requests' && location.pathname.startsWith('/instructor/requests')) || (to === '/instructor/sessions' && location.pathname.startsWith('/instructor/sessions')) || (to === '/instructor/skills' && location.pathname.startsWith('/instructor/skills')) ? ' is-active' : '')}`}>
              <Icon size={18} aria-hidden="true" />{label}
            </NavLink>
          ))}
        </div>}
        <button ref={moreTriggerRef} type="button" className={`mobile-primary-nav__item${moreActive || moreOpen ? ' is-active' : ''}`} aria-label="More pages" aria-haspopup="true" aria-expanded={moreOpen} aria-controls="mobile-more-menu" onClick={() => moreOpen ? setMoreOpen(false) : activateMore()}>
          <MoreHorizontal size={20} aria-hidden="true" /><span>More</span>
        </button>
      </div>
    </nav>
    </>
  )
}
