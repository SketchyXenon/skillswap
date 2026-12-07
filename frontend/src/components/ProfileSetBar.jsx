import React from 'react';
import { NavLink } from 'react-router-dom';

const settingsItems = [
  { to: '/settings/profile',       label: 'Edit Profile',    icon: '👤' },
  { to: '/settings/account',       label: 'Account',         icon: '⚙️' },
  { to: '/settings/skills',        label: 'My Skills',       icon: '🎯' },
  { to: '/settings/notifications', label: 'Notifications',   icon: '🔔' },
  { to: '/settings/privacy',       label: 'Privacy',         icon: '🔒' },
];

const linkBase = 'flex items-center gap-3 px-4 py-2.5 text-sm transition-colors';

export default function ProfileSettingsBar() {
  return (
    <section
      className="mt-6 pt-4 border-t border-gray-200"
      aria-label="Profile settings"
    >
      <header className="px-4 pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Profile Settings
        </h2>
      </header>

      <nav>
        <ul className="list-none m-0 p-0">
          {settingsItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? `${linkBase} bg-indigo-50 text-indigo-600 font-semibold border-l-4 border-indigo-600`
                    : `${linkBase} text-gray-700 hover:bg-indigo-50 hover:text-indigo-600`
                }
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}