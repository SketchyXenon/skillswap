import React from 'react';
import { NavLink } from 'react-router-dom';
import { UserPen, Settings, Target, Bell, Lock } from 'lucide-react';

const settingsItems = [
  { to: '/settings/profile',       label: 'Edit Profile',  Icon: UserPen },
  { to: '/settings/account',       label: 'Account',       Icon: Settings },
  { to: '/settings/skills',        label: 'My Skills',     Icon: Target },
  { to: '/settings/notifications', label: 'Notifications', Icon: Bell },
  { to: '/privacy',               label: 'Privacy',       Icon: Lock },
];

const linkBase =
  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-semibold no-underline transition-colors';

export default function ProfileSettingsBar() {
  return (
    <section aria-label="Profile settings">
      <header className="px-3.5 pb-2">
        <h2 className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
          Profile Settings
        </h2>
      </header>

      <nav>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {settingsItems.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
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
    </section>
  );
}
