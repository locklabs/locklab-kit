import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ShieldCheck, ShieldOff, Edit3, Trash2, Users, LogOut, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import Modal from '../../primitives/Modal.jsx';
import UserEditModal from '../modals/UserEditModal.jsx';
import BulkEditUsersModal from '../modals/BulkEditUsersModal.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'registered', label: 'Registered' },
  { id: 'guests', label: 'Guests' }
];

function summarizeBulkResult(prefix, res) {
  const skippedCount = res?.skipped?.length || 0;
  if (!skippedCount) return `${prefix}.`;
  const preview = res.skipped.slice(0, 2).map(s => `${s.id}: ${s.reason}`).join('; ');
  const suffix = skippedCount > 2 ? ` (+${skippedCount - 2} more)` : '';
  return `${prefix} (${skippedCount} skipped — ${preview}${suffix}).`;
}

export function createLatestRequestGuard() {
  let latestSeq = 0;
  return {
    next() {
      latestSeq += 1;
      return latestSeq;
    },
    isCurrent(seq) {
      return seq === latestSeq;
    }
  };
}

export function shouldDeferFilterPageReset(prevKey, nextKey, page) {
  if (prevKey === nextKey) return { changed: false, deferFetch: false };
  return { changed: true, deferFetch: page !== 1 };
}

export function UsersTab({ adminFetch, currentUserId, setActionStatus, renderUserBadges, extraEditFields = [] }) {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [editingUser, setEditingUser] = useState(null);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [deleteTargets, setDeleteTargets] = useState([]);
  const [busy, setBusy] = useState(false);

  const pageSize = 50;
  const requestGuardRef = useRef(null);
  if (!requestGuardRef.current) requestGuardRef.current = createLatestRequestGuard();
  const lastFilterKeyRef = useRef(`${search}\0${filter}`);

  const load = useCallback(async () => {
    const reqId = requestGuardRef.current.next();
    try {
      const params = new URLSearchParams({
        search,
        filter,
        page: String(page),
        limit: String(pageSize)
      });
      const data = await adminFetch(`/api/admin/users?${params}`);
      if (!requestGuardRef.current.isCurrent(reqId)) return;
      setUsers(data.users || []);
      setTotal(Number(data.total || 0));
    } catch (err) {
      if (!requestGuardRef.current.isCurrent(reqId)) return;
      setActionStatus(err.message, 'error');
    }
  }, [adminFetch, search, filter, page, setActionStatus]);

  useEffect(() => {
    const filterKey = `${search}\0${filter}`;
    const { changed, deferFetch } = shouldDeferFilterPageReset(lastFilterKeyRef.current, filterKey, page);
    if (changed) {
      lastFilterKeyRef.current = filterKey;
      if (deferFetch) {
        setPage(1);
        return;
      }
    }
    load();
  }, [load, search, filter, page]);

  const selectableVisible = useMemo(() => users.filter(u => u.id !== 'SYSTEM01'), [users]);
  const allVisibleSelected = selectableVisible.length > 0 && selectableVisible.every(u => selectedIds.has(u.id));
  const selectedList = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const toggleSelectOne = id => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allVisibleSelected) selectableVisible.forEach(u => next.delete(u.id));
      else selectableVisible.forEach(u => next.add(u.id));
      return next;
    });
  };

  const selectVisibleGuests = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      users.filter(u => !u.registered && u.id !== 'SYSTEM01').forEach(u => next.add(u.id));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const toggleRole = async target => {
    try {
      await adminFetch(`/api/admin/users/${encodeURIComponent(target.id)}/role`, {
        method: 'POST',
        body: JSON.stringify({ isAdmin: !target.isAdmin })
      });
      setActionStatus(`${!target.isAdmin ? 'Granted' : 'Removed'} admin role for ${target.nickname} (${target.id}).`);
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  };

  const pruneGuests = async () => {
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/users/guests', { method: 'DELETE', body: '{}' });
      setActionStatus(`Pruned ${res.removed} empty guest user(s).`);
      clearSelection();
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkSignOut = async () => {
    if (!selectedList.length) return;
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/users/bulk', {
        method: 'POST',
        body: JSON.stringify({ action: 'revoke_sessions', userIds: selectedList })
      });
      setActionStatus(summarizeBulkResult(`Signed out ${res.affectedCount} user(s)`, res));
      clearSelection();
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargets.length) return;
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/users/bulk', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', userIds: deleteTargets })
      });
      setActionStatus(summarizeBulkResult(`Deleted ${res.deletedCount} user(s)`, res));
      setSelectedIds(prev => {
        const next = new Set(prev);
        deleteTargets.forEach(id => next.delete(id));
        return next;
      });
      setDeleteTargets([]);
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const canDeleteUser = u => u.id !== 'SYSTEM01' && u.id !== currentUserId && !u.isBootstrapAdmin && !u.isEmailAdmin;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="search"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search users by ID, display name, or email..."
            aria-label="Search users"
            className="flex-1 min-w-[200px] max-w-md min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
          />
          <div className="inline-flex items-center gap-1" role="group" aria-label="Filter user type">
            {FILTERS.map(f => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  setPage(1);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition ${
                  filter === f.id
                    ? 'btn-accent border-transparent'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={pruneGuests}
          disabled={busy}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{busy ? 'Working...' : 'Prune Empty Guests'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-h-[44px] px-2 inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
              disabled={selectableVisible.length === 0}
              className="w-4 h-4 accent-current"
            />
            <span>Select page ({selectableVisible.length})</span>
          </label>
          <button
            type="button"
            onClick={selectVisibleGuests}
            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            Select Guests
          </button>
        </div>

        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <span>{total.toLocaleString()} total · Page {page} of {totalPages}</span>
          {totalPages > 1 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Previous users page"
                className="touch-target rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                aria-label="Next users page"
                className="touch-target rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {selectedList.length > 0 && (
        <div
          role="region"
          aria-label="Bulk user actions"
          className="p-3 rounded-2xl border-2 border-accent/50 surface-card flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <span className="px-2.5 py-1 rounded-full badge-accent">{selectedList.length} selected</span>
            <button
              type="button"
              onClick={clearSelection}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkEditOpen(true)}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl btn-accent font-semibold inline-flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bulk Edit</span>
            </button>
            <button
              type="button"
              onClick={handleBulkSignOut}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteTargets(selectedList)}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl border border-rose-500/50 text-rose-700 dark:text-rose-300 font-semibold inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete Selected</span>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {users.map(u => {
          const isSelected = selectedIds.has(u.id);
          const disabledSelect = u.id === 'SYSTEM01';
          return (
            <div
              key={u.id}
              className={`p-3 sm:p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 transition ${
                isSelected ? 'border-accent bg-accent/5' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <label className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={disabledSelect}
                    onChange={() => toggleSelectOne(u.id)}
                    aria-label={`Select ${u.nickname} (${u.id})`}
                    className="w-4 h-4 accent-current"
                  />
                </label>

                <div className="text-xs space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-slate-900 dark:text-white">{u.nickname}</strong>
                    <span className="font-mono text-slate-600 dark:text-slate-400">{u.id}</span>
                    {u.isAdmin && <span className="px-2 py-0.5 rounded-full badge-accent font-semibold">Admin</span>}
                    {!u.registered && <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Guest</span>}
                    {typeof renderUserBadges === 'function' && renderUserBadges(u)}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 truncate">{u.email || 'No email assigned'}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(u)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>

                {u.registered && u.id !== currentUserId && !u.isBootstrapAdmin && (
                  <button
                    type="button"
                    onClick={() => toggleRole(u)}
                    className="min-h-[44px] px-3 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {u.isAdmin ? <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" /> : <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{u.isAdmin ? 'Remove admin' : 'Make admin'}</span>
                  </button>
                )}

                {canDeleteUser(u) && (
                  <button
                    type="button"
                    onClick={() => setDeleteTargets([u.id])}
                    aria-label={`Delete ${u.nickname} (${u.id})`}
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {users.length === 0 && (
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
            No matching users found.
          </div>
        )}
      </div>

      <UserEditModal
        isOpen={Boolean(editingUser)}
        user={editingUser}
        adminFetch={adminFetch}
        extraFields={extraEditFields}
        onClose={() => setEditingUser(null)}
        onSaved={() => {
          setEditingUser(null);
          setActionStatus('Updated user record.');
          load();
        }}
      />

      <BulkEditUsersModal
        isOpen={bulkEditOpen}
        userIds={selectedList}
        adminFetch={adminFetch}
        onClose={() => setBulkEditOpen(false)}
        onApplied={res => {
          setBulkEditOpen(false);
          setActionStatus(summarizeBulkResult(`Updated ${res.updatedCount} user(s)`, res));
          clearSelection();
          load();
        }}
      />

      <Modal
        isOpen={deleteTargets.length > 0}
        onClose={() => setDeleteTargets([])}
        title={`Delete ${deleteTargets.length} User${deleteTargets.length === 1 ? '' : 's'}?`}
        icon={AlertTriangle}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTargets([])}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
            >
              {busy ? 'Deleting...' : `Delete ${deleteTargets.length} User${deleteTargets.length === 1 ? '' : 's'}`}
            </button>
          </div>
        }
      >
        <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
          <p>
            This permanently deletes the selected user record(s) along with their sessions, passkeys, and OAuth links.
          </p>
          <p className="text-slate-600 dark:text-slate-400">
            Protected identities (your own account, the recovery administrator, and <code>ADMIN_EMAILS</code> admins) are automatically skipped.
          </p>
        </div>
      </Modal>
    </div>
  );
}

export default UsersTab;
