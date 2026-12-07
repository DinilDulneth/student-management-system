'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';

const adminLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: '◧' },
  { href: '/admin/students', label: 'Students', icon: '◉' },
  { href: '/admin/courses', label: 'Courses', icon: '▤' },
  { href: '/admin/enrollments', label: 'Enrollments', icon: '⇄' },
  { href: '/profile', label: 'Profile', icon: '◇' }
];

const studentLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: '◧' },
  { href: '/my-courses', label: 'My Courses', icon: '▤' },
  { href: '/profile', label: 'Profile', icon: '◇' }
];

export function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = user?.role === 'admin' ? adminLinks : studentLinks;

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">Y</span>
          <div>
            <strong>YMBA FutureGen</strong>
            <small>Student Management</small>
          </div>
        </div>

        <nav className="side-nav" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href || pathname.startsWith(`${link.href}/`) ? 'active' : ''}
              onClick={() => setOpen(false)}
            >
              <span className="nav-icon">{link.icon}</span>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="role-chip">{user?.role}</span>
          <button type="button" className="btn btn-ghost btn-block" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation"
            onClick={() => setOpen((value) => !value)}
          >
            ☰
          </button>
          <div className="topbar-title">Welcome back, {user?.firstName}</div>
          <div className="user-chip">
            <span className="avatar">{user?.firstName?.[0]}{user?.lastName?.[0]}</span>
            <span className="user-chip-name">{user?.firstName} {user?.lastName}</span>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>

      {open && <button type="button" className="sidebar-overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    </div>
  );
}
