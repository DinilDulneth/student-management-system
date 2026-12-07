'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import type { Role } from '@/lib/types';

export function Protected({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  const allowed = !roles || (user !== null && roles.includes(user.role));

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && !allowed) {
      router.replace('/dashboard');
    }
  }, [loading, user, allowed, router]);

  if (loading) {
    return (
      <div className="state-panel">
        <div className="spinner" />
        <p>Loading your workspace…</p>
      </div>
    );
  }

  if (!user || !allowed) {
    return null;
  }

  return <>{children}</>;
}
