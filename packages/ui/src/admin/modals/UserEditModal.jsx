import React, { useState, useEffect } from 'react';
import { UserCog } from 'lucide-react';
import Modal from '../../primitives/Modal.jsx';

export function UserEditModal({ isOpen, user, adminFetch, onClose, onSaved, extraFields = [] }) {
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [extras, setExtras] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setNickname(user.nickname || '');
      setEmail(user.email || '');
      const initialExtras = {};
      for (const f of extraFields) {
        initialExtras[f.name] = user[f.name] ?? '';
      }
      setExtras(initialExtras);
      setError('');
    }
  }, [isOpen, user, extraFields]);

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await adminFetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ nickname, email: email.trim() || null, ...extras })
      });
      onSaved();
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
      title={`Edit User — ${user?.id || ''}`}
      icon={UserCog}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            Cancel
          </button>
          <button type="submit" form="locklab-edit-user-form" disabled={saving} className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      }
    >
      <form id="locklab-edit-user-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        {error && <p role="alert" className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 font-medium">{error}</p>}
        <label className="block space-y-1">
          <span className="font-semibold">Display Name</span>
          <input
            type="text"
            value={nickname}
            onChange={e => setNickname(e.target.value)}
            maxLength={32}
            required
            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Email Address (blank to clear)</span>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="user@example.com"
            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
          />
        </label>
        {extraFields.map(f => (
          <label key={f.name} className="block space-y-1">
            <span className="font-semibold">{f.label}</span>
            <input
              type={f.type || 'text'}
              value={extras[f.name] ?? ''}
              onChange={e => setExtras(prev => ({ ...prev, [f.name]: e.target.value }))}
              placeholder={f.placeholder || ''}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </label>
        ))}
      </form>
    </Modal>
  );
}

export default UserEditModal;
