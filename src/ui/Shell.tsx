import { NavLink, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { APP_NAME, APP_VERSION } from '@/core/version';

const navItems = [
  { to: '/', label: 'Projects', icon: '◉' },
  { to: '/welcome', label: 'Walkthrough', icon: '★' },
  { to: '/import', label: 'Import', icon: '↓' },
  { to: '/ethograms', label: 'Ethograms', icon: '☰' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
  { to: '/about', label: 'About', icon: '?' },
];

export default function Shell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  return (
    <div className="flex h-full">
      <aside className="flex w-56 shrink-0 flex-col border-r border-white/5 bg-bg-soft">
        <div className="px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-md bg-accent text-bg font-bold">
              W
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold">WelfareTrace</div>
              <div className="text-[10px] text-ink-muted">Behavior Review Workbench</div>
            </div>
          </div>
        </div>
        <nav className="mt-2 flex-1 space-y-1 px-2">
          {navItems.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-md px-3 py-2 text-sm transition ${
                  isActive
                    ? 'bg-accent/15 text-accent'
                    : 'text-ink-dim hover:bg-white/5 hover:text-ink'
                }`
              }
            >
              <span className="w-4 text-center text-ink-muted">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/5 px-4 py-3 text-[10px] text-ink-muted">
          <div>v{APP_VERSION}</div>
          <div className="mt-1">Local-first · IndexedDB</div>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-white/5 bg-bg-soft/60 px-5 py-2.5 backdrop-blur">
          <div className="text-sm text-ink-dim">
            <span className="text-ink">{APP_NAME}</span>
            <span className="mx-2 text-ink-muted">·</span>
            <span className="font-mono text-xs">{loc.pathname}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="pill-info">local-first</span>
            <span className="pill-ok">no server</span>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-auto bg-bg">
          <div className="mx-auto max-w-7xl p-5">{children}</div>
        </div>
      </main>
    </div>
  );
}
