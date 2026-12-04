import React from 'react';
import { ShieldAlert } from 'lucide-react';

/**
 * Standardized Admin Control Plane loading and authorization gate across all LockLab apps.
 */
export function LockLabAdminGate({
  loading = false,
  isAuthorized = false,
  LinkComponent = 'a',
  signInHref = '/signin?returnTo=/admin',
  title = 'Administrator Access Required',
  description = 'Sign in with an administrator account (Passkey, OIDC, Magic Link, or Recovery Admin) to open the control plane.',
  loadingLabel = 'Checking permissions...',
  children = null
}) {
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-400">
        {loadingLabel}
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="surface-card border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">{description}</p>
          <LinkComponent
            href={signInHref}
            className="min-h-[44px] px-5 rounded-xl btn-accent inline-flex items-center justify-center text-sm font-semibold"
          >
            Sign In
          </LinkComponent>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default LockLabAdminGate;
