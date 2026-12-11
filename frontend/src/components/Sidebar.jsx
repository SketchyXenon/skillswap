import { NavLink } from 'react-router-dom';
import { House, HandHelping, Search, Sparkles, ArrowLeftRight, Trophy, Calendar } from 'lucide-react';
import ProfileSettingsBar from './ProfileSetBar.jsx';

// Deletion confirmation is removed at the action level (no confirm() before delete).
const mainNav = [
  { to: '/',             label: 'Dashboard',    Icon: House },
  { to: '/offers',       label: 'Offers',       Icon: HandHelping },
  { to: '/needs',        label: 'Needs',        Icon: Search },
  { to: '/matches',      label: 'Matches',      Icon: Sparkles },
  { to: '/requests',     label: 'Requests',     Icon: ArrowLeftRight },
  { to: '/sessions',     label: 'Sessions',     Icon: Calendar },
  { to: '/achievements', label: 'Achievements', Icon: Trophy },
];

const linkBase =
  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-semibold no-underline transition-colors';

export default function Sidebar({ footer }) {
  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col gap-5 overflow-y-auto bg-brand-deep px-4 py-6 text-white">
      <div className="px-2 text-[22px] font-extrabold tracking-tight">SkillSwap</div>

      <nav aria-label="Main">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {mainNav.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  isActive
                    ? `${linkBase} bg-white text-[#061826] dark:bg-white/15 dark:text-white`
                    : `${linkBase} text-slate-300 hover:bg-white/10 hover:text-white`
                }
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="h-px shrink-0 bg-white/15" />

      {/* Needs restyling for the navy background - see notes */}
      <ProfileSettingsBar />

      <div className="mt-auto">{footer}</div>
    </aside>
  );
}