'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { errorMessage } from '@/lib/api';

function LoginForm() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('admin@ymba.edu');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const signedIn = await login(email, password);
      const requested = searchParams.get('next');
      const safeNext = requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : null;
      const target = safeNext && !(safeNext.startsWith('/admin') && signedIn.role !== 'admin') ? safeNext : '/dashboard';
      router.replace(target);
      router.refresh();
    } catch (signInError) {
      setError(errorMessage(signInError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="login-brand">
          <span className="brand-mark">Y</span>
          <div>
            <strong>YMBA FutureGen</strong>
            <div className="brand-subtitle">Student Management System</div>
          </div>
        </div>

        <div className="login-copy">
          <h1>One workspace for students, courses and enrollment.</h1>
          <p>
            Secure role-based access with JWT authentication, refresh token rotation and a responsive admin panel.
          </p>
          <div className="login-points">
            <div className="login-point"><span>✓</span> Admin dashboards and CSV exports</div>
            <div className="login-point"><span>✓</span> Student profiles and enrolled courses</div>
            <div className="login-point"><span>✓</span> Search, filters and pagination</div>
          </div>
        </div>

        <div className="brand-subtitle">Built for the YMBA FutureGen technical assessment.</div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <span className="eyebrow">Welcome back</span>
          <h2>Sign in</h2>
          <p className="subtitle">Use your administrator or student account to continue.</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field full">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="field full">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                className="input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block full" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="demo-box">
            <strong>Demo credentials</strong>
            Admin: admin@ymba.edu / Admin@123<br />
            Student: nimal@student.ymba.edu / Student@123
          </div>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="state-panel"><div className="spinner" /><p>Loading…</p></div>}>
      <LoginForm />
    </Suspense>
  );
}
