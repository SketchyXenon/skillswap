import { NavLink } from 'react-router-dom';
import {
  House,
  HandHelping,
  Search,
  Sparkles,
  ArrowLeftRight,
  Calendar,
  Trophy,
  User,
  ShieldCheck,
  LayoutDashboard,
  BookOpen,
} from 'lucide-react';

const mainNav = [
  { to: '/',             label: 'Dashboard',    Icon: House },
  { to: '/offers',       label: 'Offers',       Icon: HandHelping },
  { to: '/needs',        label: 'Needs',        Icon: Search },
  { to: '/matches',      label: 'Matches',      Icon: Sparkles },
  { to: '/requests',     label: 'Requests',     Icon: ArrowLeftRight },
  { to: '/sessions',     label: 'Sessions',     Icon: Calendar },
  { to: '/achievements', label: 'Achievements', Icon: Trophy },
  { to: '/profile',      label: 'Profile',      Icon: User },
];

// Instructors share this sidebar but only see the tools they can use:
// no Offers, Needs, Matches or Achievements.
const instructorNav = [
  { to: '/instructor',          label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/instructor/requests', label: 'Requests',  Icon: ArrowLeftRight },
  { to: '/instructor/sessions', label: 'Sessions',  Icon: Calendar },
  { to: '/instructor/skills',   label: 'Skills',    Icon: BookOpen },
  { to: '/profile',             label: 'Profile',   Icon: User },
];

const linkBase =
  'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[14px] font-semibold no-underline transition-colors';

export default function Sidebar({ footer, user }) {
  const items = user?.role === 'INSTRUCTOR'
    ? instructorNav
    : user?.role === 'ADMIN'
      ? [...mainNav, { to: '/admin', label: 'Admin', Icon: ShieldCheck }]
      : mainNav;

  return (
    <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col gap-3 overflow-hidden bg-brand-deep px-3 py-4 text-white">
      <img
        src="/brand/skillswap-logo.svg"
        alt="SkillSwap"
        className="my-1 h-10 w-full object-contain object-left px-1 text-white"
      />

      <nav aria-label="Main">
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {items.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                className={({ isActive }) =>
                  isActive
                    ? `${linkBase} bg-white text-[#061826] dark:bg-white/15 dark:text-white`
                    : `${linkBase} text-slate-300 hover:bg-white/10 hover:text-white`
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto">{footer}</div>
    </aside>
  );
}