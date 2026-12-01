import React, { useState, useEffect } from 'react';
import { Users } from 'lucide-react';
import Modal from '../../primitives/Modal.jsx';

export function BulkEditUsersModal({ isOpen, userIds, adminFetch, onClose, onApplied }) {
  const [role, setRole] = useState('keep');
  const [nickname, setNickname] = useState('');
  const [revokeSessions, setRevokeSessions] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRole('keep');
      setNickname('');
      setRevokeSessions(false);
      setError('');
    }
  }, [isOpen]);

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await adminFetch('/api/admin/users/bulk', {
        method: 'POST',
        body: JSON.stringify({
          action: 'edit',
          userIds,
          role,
          nickname: nickname.trim() || undefined,
          revokeSessions
        })
      });
      onApplied(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Bulk Edit ${userIds.length} User${userIds.length === 1 ? '' : 's'}`}
      icon={Users}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="locklab-bulk-edit-users-form"
            disabled={saving}
            className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold"
          >
            {saving ? 'Applying...' : 'Apply Changes'}
          </button>
        </div>
      }
    >
      <form id="locklab-bulk-edit-users-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <p role="alert" className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </p>
        )}

        <label className="block space-y-1">
          <span className="font-semibold">Administrator Role</span>
          <select
            value={role}
            onChange={e => setRole(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="keep">Keep existing roles unchanged</option>
            <option value="admin">Grant Admin (registered accounts)</option>
            <option value="member">Revoke Admin (registered accounts)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-semibold">Set Display Name (optional — leave blank to keep existing)</span>
          <input
            type="text"
            value={nickname}
            onChange={e => setNickname(e.target.value)}
            maxLength={32}
            placeholder="e.g. Member"
            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
          />
        </label>

        <label className="min-h-[44px] flex items-center gap-3 px-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={revokeSessions}
            onChange={e => setRevokeSessions(e.target.checked)}
            className="w-4 h-4 accent-current"
          />
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Force sign out (revoke all active sessions for selected users)
          </span>
        </label>

        <p className="text-slate-600 dark:text-slate-400">
          Your own account, the recovery admin, and emails configured in <code>ADMIN_EMAILS</code> are automatically protected from self-demotion or lockout.
        </p>
      </form>
    </Modal>
  );
}

export default BulkEditUsersModal;
