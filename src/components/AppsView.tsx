import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus } from 'lucide-react';
import type { AppApiKeyDTO, AppDTO, CouponDTO } from '../contracts';
import { apiRequest } from '../lib/apiClient';

export const AppsView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [apiKeys, setApiKeys] = useState<AppApiKeyDTO[]>([]);
  const [newSecretBanner, setNewSecretBanner] = useState<{ keyId: string; rawSecret: string } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [newAppKey, setNewAppKey] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppPkg, setNewAppPkg] = useState('');
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadApps = async () => {
    try {
      const [aRes, cRes] = await Promise.all([
        apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps'),
        apiRequest<{ coupons: CouponDTO[] }>('/admin/v1/coupons'),
      ]);
      setApps(aRes.apps);
      setCoupons(cRes.coupons);
      if (!selectedAppId && aRes.apps[0]) {
        setSelectedAppId(aRes.apps[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load apps.');
    }
  };

  const loadKeys = async (appId: string) => {
    try {
      const res = await apiRequest<{ apiKeys: AppApiKeyDTO[] }>(`/admin/v1/apps/${appId}/api-keys`);
      setApiKeys(res.apiKeys);
    } catch {
      setApiKeys([]);
    }
  };

  useEffect(() => {
    void loadApps();
  }, []);

  useEffect(() => {
    if (selectedAppId) void loadKeys(selectedAppId);
  }, [selectedAppId]);

  const handleCreateApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/admin/v1/apps', {
        method: 'POST',
        body: JSON.stringify({
          appKey: newAppKey,
          name: newAppName,
          androidPackageName: newAppPkg || null,
        }),
      });
      setNewAppKey('');
      setNewAppName('');
      setNewAppPkg('');
      setNotice('App registered.');
      await loadApps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create app.');
    }
  };

  const handleUpdateApp = async (app: AppDTO, patch: Partial<AppDTO>) => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/apps/${app.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setNotice(`Updated ${app.name}.`);
      await loadApps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update app.');
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    setError(null);
    try {
      const res = await apiRequest<{ apiKey: AppApiKeyDTO; rawSecret: string }>(
        `/admin/v1/apps/${selectedAppId}/api-keys`,
        {
          method: 'POST',
          body: JSON.stringify({ label: newKeyLabel || 'Backend API Key' }),
        }
      );
      setNewSecretBanner({ keyId: res.apiKey.keyId, rawSecret: res.rawSecret });
      setNewKeyLabel('');
      await loadKeys(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create API key.');
    }
  };

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 2000);
    } catch {
      setError('Clipboard copy failed — select and copy the value manually.');
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    setError(null);
    try {
      await apiRequest(`/admin/v1/api-keys/${keyId}/revoke`, { method: 'POST' });
      await loadKeys(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke API key.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F172A]">Apps &amp; API Keys</h2>
        <p className="text-sm text-[#64748B]">
          Register Oryktek apps, switch the auto-applied launch promo coupon on/off, toggle referrals, and manage backend API keys.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-sm text-[#15803D]">
          {notice}
        </div>
      )}

      <div className="grid gap-4">
        {apps.map((app) => {
          const appCoupons = coupons.filter((c) => !c.appId || c.appId === app.id);
          return (
            <div key={app.id} className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">{app.name}</h3>
                  <p className="text-xs font-mono text-[#64748B]">
                    key: {app.appKey}
                    {app.androidPackageName ? ` · pkg: ${app.androidPackageName}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedAppId(app.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    selectedAppId === app.id
                      ? 'bg-[#1D4ED8] text-white'
                      : 'border border-[#DCE1E8] text-[#334155]'
                  }`}
                >
                  {selectedAppId === app.id ? 'Viewing Keys' : 'Manage API Keys'}
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#DCE1E8]">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569]">
                    Auto-Applied Launch Promo Coupon
                  </label>
                  <select
                    value={app.launchPromoCouponId ?? ''}
                    onChange={(e) =>
                      void handleUpdateApp(app, {
                        launchPromoCouponId: e.target.value || null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                  >
                    <option value="">None (Launch Promo OFF — Paid Mode)</option>
                    {appCoupons.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name} ({c.isActive ? 'Active' : 'Inactive'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end gap-4">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={app.referralsEnabled}
                      onChange={(e) =>
                        void handleUpdateApp(app, { referralsEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    Referrals Enabled
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={app.isActive}
                      onChange={(e) => void handleUpdateApp(app, { isActive: e.target.checked })}
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    App Active
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedAppId && (
        <div className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-bold text-[#0F172A]">Backend API Keys</h3>
          </div>

          <form onSubmit={handleCreateKey} className="flex flex-wrap gap-3">
            <input
              type="text"
              value={newKeyLabel}
              onChange={(e) => setNewKeyLabel(e.target.value)}
              placeholder="Key label (e.g. OryFend Production)"
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer"
            >
              Generate API Key
            </button>
          </form>

          {newSecretBanner && (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border-2 border-[#F59E0B] text-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[#92400E]">
                  Copy this API Secret now — it is hashed in the database and will never be shown again.
                </p>
                <button
                  type="button"
                  onClick={() => setNewSecretBanner(null)}
                  className="text-xs font-semibold text-[#92400E] hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#FDE68A] rounded-lg px-3 py-2">
                  <span className="font-mono text-xs text-[#0F172A] break-all">
                    <strong>BILLING_APP_KEY=</strong>
                    {newSecretBanner.keyId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('key', newSecretBanner.keyId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    {copiedField === 'key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'key' ? 'Copied' : 'Copy Key'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#FDE68A] rounded-lg px-3 py-2">
                  <span className="font-mono text-xs text-[#0F172A] break-all">
                    <strong>BILLING_APP_SECRET=</strong>
                    {newSecretBanner.rawSecret}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('secret', newSecretBanner.rawSecret)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    {copiedField === 'secret' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'secret' ? 'Copied' : 'Copy Secret'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'env',
                      `BILLING_API_URL=http://localhost:4000\nBILLING_APP_KEY=${newSecretBanner.keyId}\nBILLING_APP_SECRET=${newSecretBanner.rawSecret}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                >
                  {copiedField === 'env' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'env' ? 'Copied .env Snippet' : 'Copy Full .env Snippet'}
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-[#DCE1E8]">
            {apiKeys.length === 0 ? (
              <p className="text-sm text-[#64748B] py-2">No API keys created yet.</p>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{k.label}</p>
                    <p className="font-mono text-xs text-[#64748B]">{k.keyId}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        k.isActive
                          ? 'bg-[#F0FDF4] text-[#15803D]'
                          : 'bg-[#FEF2F2] text-[#B91C1C]'
                      }`}
                    >
                      {k.isActive ? 'Active' : 'Revoked'}
                    </span>
                    {k.isActive && (
                      <button
                        onClick={() => void handleRevokeKey(k.id)}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={handleCreateApp}
        className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-5 h-5 text-[#1D4ED8]" />
          <h3 className="text-base font-bold text-[#0F172A]">Register Future Oryktek App</h3>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            type="text"
            value={newAppKey}
            onChange={(e) => setNewAppKey(e.target.value)}
            placeholder="app_key (e.g. orynote)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <input
            required
            type="text"
            value={newAppName}
            onChange={(e) => setNewAppName(e.target.value)}
            placeholder="Display Name"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <input
            type="text"
            value={newAppPkg}
            onChange={(e) => setNewAppPkg(e.target.value)}
            placeholder="Android package (optional)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold cursor-pointer"
        >
          Register App
        </button>
      </form>
    </div>
  );
};
