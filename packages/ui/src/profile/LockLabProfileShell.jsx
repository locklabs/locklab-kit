import React, { useState, useEffect } from 'react';
import { Fingerprint, LogOut, Smartphone, Save, Shield } from 'lucide-react';
import AppearanceControlsSection from './AppearanceControlsSection.jsx';

export function LockLabProfileShell({
  title = 'Profile & Appearance',
  subtitle = 'Manage your identity, passkeys, 3-axis platform theme, and installable PWA settings.',
  LinkComponent = 'a',
  user = null,
  appConfig = null,
  onUpdateNickname,
  onRegisterPasskey,
  onLogout,
  webAuthnSupported = false,
  pwaState = null,
  palettes,
  children = null
}) {
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.nickname) setNickname(user.nickname);
  }, [user?.nickname]);

  const handleNicknameSave = async e => {
    e.preventDefault();
    if (!onUpdateNickname) return;
    setError('');
    setStatus('');
    try {
      await onUpdateNickname(nickname);
      setStatus('Display name updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRegisterPasskey = async () => {
    if (!onRegisterPasskey) return;
    setError('');
    setStatus('');
    try {
      await onRegisterPasskey();
      setStatus('Passkey registered successfully.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{title}</h1>
        {subtitle && <p className="text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>

      {status && <p role="status" aria-live="polite" className="p-3 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-medium">{status}</p>}
      {error && <p role="alert" className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-medium">{error}</p>}

      <section aria-label="Account identity" className="surface-card border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Identity</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              ID: <code className="font-mono">{user?.id || 'Guest'}</code> · {user?.authenticated ? `Signed in (${user.email || 'admin'})` : 'Local Guest Session'}
            </p>
          </div>
          {user?.isAdmin && (
            <LinkComponent href="/admin" className="min-h-[44px] px-4 rounded-xl badge-accent text-xs font-semibold inline-flex items-center gap-1.5">
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Open Admin Panel</span>
            </LinkComponent>
          )}
        </div>

        {onUpdateNickname && (!appConfig?.requireAuth || user?.authenticated) && (
          <form onSubmit={handleNicknameSave} className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[200px] space-y-1 text-xs">
              <span className="font-semibold">Display Name</span>
              <input
                type="text"
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                maxLength={32}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm"
              />
            </label>
            <button type="submit" className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5">
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Save Name</span>
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          {user?.authenticated && webAuthnSupported && onRegisterPasskey && (
            <button type="button" onClick={handleRegisterPasskey} className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5">
              <Fingerprint className="w-4 h-4" aria-hidden="true" />
              <span>Add Passkey ({user.passkeyCount || 0}/10)</span>
            </button>
          )}
          {user?.authenticated && onLogout ? (
            <button type="button" onClick={onLogout} className="min-h-[44px] px-4 rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5">
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <LinkComponent href="/signin" className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center">
              Sign In / Upgrade Account
            </LinkComponent>
          )}
        </div>
      </section>

      <AppearanceControlsSection palettes={palettes} />

      <section aria-label="Progressive Web App installation" className="surface-card border border-slate-200 dark:border-slate-800 p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Installable App (PWA)</span>
            </h2>
            {pwaState?.appVersion && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                v{String(pwaState.appVersion).replace(/^v/, '')}{pwaState.shortCommit ? ` (${pwaState.shortCommit})` : ''}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {pwaState?.isStandalone
              ? 'Running in standalone installed app mode.'
              : 'Install to your home screen or desktop for offline shell & share-target support.'}
          </p>
        </div>
        {pwaState?.isInstallable && !pwaState?.isStandalone && typeof pwaState?.installApp === 'function' && (
          <button type="button" onClick={pwaState.installApp} className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold">
            Install App
          </button>
        )}
      </section>

      {children && (
        <div data-locklab-zone="profile-app-sections" className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-6">
          {children}
        </div>
      )}
    </div>
  );
}

export default LockLabProfileShell;
