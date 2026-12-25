import React, { useState, useEffect, useCallback } from 'react';
import { Save, RotateCcw } from 'lucide-react';

export function SystemConfigTab({ adminFetch, setActionStatus }) {
  const [settings, setSettings] = useState([]);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminFetch('/api/admin/settings');
      setSettings(data.settings || []);
      const initial = {};
      for (const s of data.settings || []) initial[s.key] = s.value ?? '';
      setDraft(initial);
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  }, [adminFetch, setActionStatus]);

  useEffect(() => { load(); }, [load]);

  const handleBatchSave = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {};
      for (const s of settings) {
        if (!s.isEnvOverridden && draft[s.key] !== (s.value ?? '')) {
          payload[s.key] = draft[s.key];
        }
      }
      const res = await adminFetch('/api/admin/settings/batch', {
        method: 'POST',
        body: JSON.stringify({ settings: payload })
      });
      setActionStatus(`Saved ${res.updatedCount} setting(s).`);
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async key => {
    try {
      await adminFetch(`/api/admin/settings/${encodeURIComponent(key)}`, { method: 'DELETE' });
      setActionStatus(`Reset ${key} to default.`);
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  };

  const categories = Array.from(new Set(settings.map(s => s.category)));

  return (
    <form onSubmit={handleBatchSave} className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Precedence: <strong>ENV Override &gt; Database Setting &gt; Code Default</strong>. Secrets stay masked as <code>********</code> unless replaced.
        </p>
        <button type="submit" disabled={saving} className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      {categories.map(cat => (
        <section key={cat} className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-accent">{cat}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {settings.filter(s => s.category === cat).map(s => (
              <div key={s.key} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`cfg-${s.key}`} className="text-xs font-bold text-slate-900 dark:text-white">
                    {s.label}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {s.isEnvOverridden && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                        ENV Override
                      </span>
                    )}
                    {s.hasDbValue && !s.isEnvOverridden && (
                      <button
                        type="button"
                        onClick={() => handleReset(s.key)}
                        aria-label={`Reset ${s.label}`}
                        className="touch-target rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{s.description}</p>
                {s.type === 'boolean' ? (
                  <select
                    id={`cfg-${s.key}`}
                    disabled={s.isEnvOverridden}
                    value={String(draft[s.key] ?? s.defaultValue)}
                    onChange={e => setDraft(prev => ({ ...prev, [s.key]: e.target.value }))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                  >
                    <option value="false">Disabled (false)</option>
                    <option value="true">Enabled (true)</option>
                  </select>
                ) : s.type === 'select' ? (
                  <select
                    id={`cfg-${s.key}`}
                    disabled={s.isEnvOverridden}
                    value={String(draft[s.key] ?? s.defaultValue)}
                    onChange={e => setDraft(prev => ({ ...prev, [s.key]: e.target.value }))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                  >
                    {(s.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                ) : (
                  <input
                    id={`cfg-${s.key}`}
                    type={s.type === 'secret' ? 'password' : s.type === 'number' ? 'number' : 'text'}
                    disabled={s.isEnvOverridden}
                    value={draft[s.key] ?? ''}
                    onChange={e => setDraft(prev => ({ ...prev, [s.key]: e.target.value }))}
                    placeholder={s.type === 'secret' && s.hasSecret ? '********' : s.defaultValue}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </form>
  );
}

export default SystemConfigTab;
