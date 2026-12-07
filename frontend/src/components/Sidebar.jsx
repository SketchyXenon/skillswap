import React from 'react';
import { NavLink } from 'react-router-dom';
import ProfileSettingsBar from './ProfileSettingsBar';

// Removed from nav per request:
//   - Swap Requests   (was /swaps)
//   - Sessions        (was /sessions)
//   - Achievements    (was /achievements)
// Deletion confirmation is removed at the action level (no confirm() before delete).
const mainNav = [
  { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { to: '/skills',    label: 'Skills',    icon: '🎯' },
  { to: '/matches',   label: 'Matches',   icon: '✨' },
  { to: '/reviews',   label: 'Reviews',   icon: '⭐' },
  { to: '/streak',    label: 'Streak',    icon: '🔥' },
];

const linkBase = 'flex items-center gap-3 px-4 py-2.5 text-sm transition-colors';

export default function Sidebar() {
  return (
    <aside className="w-60 h-screen sticky top-0 flex flex-col bg-white border-r border-gray-200 overflow-y-auto">
      <div className="px-4 py-5 text-lg font-bold text-indigo-600">
        SkillSwap
      </div>

      <nav className="flex-1" aria-label="Main">
        <ul className="list-none m-0 p-0">
          {mainNav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? `${linkBase} bg-indigo-50 text-indigo-600 font-semibold border-l-4 border-indigo-600`
                    : `${linkBase} text-gray-700 hover:bg-gray-100 hover:text-gray-900`
                }
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <ProfileSettingsBar />
    </aside>
  );
}