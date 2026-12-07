'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Profile } from '@/lib/types';

export default function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [address, setAddress] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    apiFetch<Profile>('/me')
      .then((result) => {
        setProfile(result);
        setFirstName(result.user.firstName);
        setLastName(result.user.lastName);
        setPhone(result.user.phone ?? '');
        setStudentCode(result.student?.studentId ?? '');
        setDateOfBirth(result.student?.dateOfBirth ?? '');
        setAddress(result.student?.address ?? '');
      })
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload: Record<string, unknown> = { firstName, lastName, phone };
      if (profile?.student) {
        if (studentCode) payload.studentId = studentCode;
        if (dateOfBirth) payload.dateOfBirth = dateOfBirth;
        payload.address = address;
      }

      const result = await apiFetch<Profile>('/me', { method: 'PATCH', body: JSON.stringify(payload) });
      setProfile(result);
      await refreshUser();
      setNotice('Profile updated successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError('');
    setPasswordNotice('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      await apiFetch('/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice('Password changed. Existing refresh tokens were revoked.');
    } catch (requestError) {
      setPasswordError(errorMessage(requestError));
    } finally {
      setChangingPassword(false);
    }
  }

  if (!profile) {
    return error ? <div className="alert alert-error">{error}</div> : <div className="state-panel"><div className="spinner" /><p>Loading profile…</p></div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">Account</span>
          <h1>My profile</h1>
          <p>Keep your contact details up to date and manage your password.</p>
        </div>
        <StatusBadge status={profile.user.status} />
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="dashboard-grid">
        <div className="card card-pad">
          <div className="section-title"><h2>Profile details</h2></div>
          <form onSubmit={handleProfileSubmit}>
            <div className="form-grid">
              <div className="field"><label>First name</label><input className="input" value={firstName} onChange={(event) => setFirstName(event.target.value)} required /></div>
              <div className="field"><label>Last name</label><input className="input" value={lastName} onChange={(event) => setLastName(event.target.value)} required /></div>
              <div className="field"><label>Email</label><input className="input" value={profile.user.email} disabled /></div>
              <div className="field"><label>Phone</label><input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} /></div>
              {profile.student && (
                <>
                  <div className="field"><label>Student ID</label><input className="input" value={studentCode} onChange={(event) => setStudentCode(event.target.value)} /></div>
                  <div className="field"><label>Date of birth</label><input className="input" type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} /></div>
                  <div className="field full"><label>Address</label><textarea className="textarea" value={address} onChange={(event) => setAddress(event.target.value)} /></div>
                </>
              )}
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-start' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
            </div>
          </form>
        </div>

        <div className="card card-pad">
          <div className="section-title"><h2>Change password</h2></div>
          <form onSubmit={handlePasswordSubmit}>
            {passwordError && <div className="alert alert-error">{passwordError}</div>}
            {passwordNotice && <div className="alert alert-success">{passwordNotice}</div>}
            <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="field"><label>Current password</label><input className="input" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required minLength={8} /></div>
              <div className="field"><label>New password</label><input className="input" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} /></div>
              <div className="field"><label>Confirm new password</label><input className="input" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} /></div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-start' }}>
              <button type="submit" className="btn btn-primary" disabled={changingPassword}>{changingPassword ? 'Updating…' : 'Update password'}</button>
            </div>
          </form>

          <div className="demo-box" style={{ marginTop: 24 }}>
            <strong>Account summary</strong>
            Role: {profile.user.role}<br />
            {profile.student ? `Enrolled: ${profile.student.enrolledAt}` : 'Administrator account'}
          </div>
        </div>
      </div>
    </>
  );
}
