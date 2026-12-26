import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type {
  AppDTO,
  CustomerDTO,
  EntitlementOverrideDTO,
  EntitlementSummaryDTO,
  PlanDTO,
} from '../contracts';
import { apiRequest } from '../lib/apiClient';

interface CustomerDetailResponse {
  customer: CustomerDTO;
  entitlements: EntitlementSummaryDTO[];
  overrides: EntitlementOverrideDTO[];
}

export const CustomersView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [customers, setCustomers] = useState<CustomerDTO[]>([]);
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);
  const [ovAppId, setOvAppId] = useState('');
  const [ovPlanId, setOvPlanId] = useState('');
  const [ovReason, setOvReason] = useState('Grandfathered early supporter');
  const [ovLifetime, setOvLifetime] = useState(true);
  const [ovExpiry, setOvExpiry] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCustomers = async (search = '') => {
    setError(null);
    try {
      const [cRes, aRes, pRes] = await Promise.all([
        apiRequest<{ customers: CustomerDTO[] }>(
          `/admin/v1/customers${search ? `?q=${encodeURIComponent(search)}` : ''}`
        ),
        apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps'),
        apiRequest<{ plans: PlanDTO[] }>('/admin/v1/plans'),
      ]);
      setCustomers(cRes.customers);
      setApps(aRes.apps);
      setPlans(pRes.plans);
      if (!ovAppId && aRes.apps[0]) setOvAppId(aRes.apps[0].id);
      if (!ovPlanId && pRes.plans[0]) setOvPlanId(pRes.plans[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customers.');
    }
  };

  useEffect(() => {
    void loadCustomers();
  }, []);

  const openCustomer = async (id: string) => {
    setError(null);
    try {
      const res = await apiRequest<CustomerDetailResponse>(`/admin/v1/customers/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer details.');
    }
  };

  const grantOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !ovAppId || !ovPlanId) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/customers/${detail.customer.id}/overrides`, {
        method: 'POST',
        body: JSON.stringify({
          appId: ovAppId,
          grantedPlanId: ovPlanId,
          reason: ovReason.trim(),
          isLifetime: ovLifetime,
          expiresAt: ovLifetime || !ovExpiry ? null : new Date(ovExpiry).toISOString(),
        }),
      });
      setNotice('Private override granted.');
      await openCustomer(detail.customer.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grant override.');
    }
  };

  const revokeOverride = async (overrideId: string) => {
    if (!detail) return;
    await apiRequest(`/admin/v1/overrides/${overrideId}/revoke`, { method: 'POST' });
    await openCustomer(detail.customer.id);
  };

  const appPlans = plans.filter((p) => p.appId === ovAppId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F172A]">Customers</h2>
        <p className="text-sm text-[#64748B]">
          Global customer directory (same verified email = same customer across all Oryktek apps).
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadCustomers(query);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer"
        >
          Search
        </button>
      </form>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE1E8] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE1E8] text-xs font-bold uppercase text-[#64748B] bg-[#F8FAFC]">
            Customers ({customers.length})
          </div>
          {customers.length === 0 ? (
            <p className="p-5 text-sm text-[#64748B]">
              No customers synced yet. Once OryFend-BackEnd calls <code>/internal/v1/customers/sync</code>, users appear here.
            </p>
          ) : (
            <div className="divide-y divide-[#DCE1E8]">
              {customers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => void openCustomer(c.id)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] cursor-pointer ${
                    detail?.customer.id === c.id ? 'bg-[#EFF6FF]' : ''
                  }`}
                >
                  <p className="font-semibold text-sm text-[#0F172A]">{c.email}</p>
                  <p className="text-xs text-[#64748B]">
                    {c.displayName || 'No display name'} · {c.countryCode}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {detail && (
          <div className="space-y-4">
            <div className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">{detail.customer.email}</h3>
                <p className="text-xs font-mono text-[#64748B]">{detail.customer.id}</p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-[#64748B]">Active Entitlements</p>
                {detail.entitlements.map((ent) => (
                  <div
                    key={ent.appKey}
                    className="p-3 rounded-xl border border-[#DCE1E8] bg-[#F8FAFC] text-sm space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F172A]">
                        {ent.appKey} — {ent.planName}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                        {ent.isLaunchPromo ? 'Launch Promo' : ent.isLifetime ? 'Lifetime' : ent.source}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569]">
                      {Object.entries(ent.features)
                        .map(([k, v]) => `${k}=${String(v)}`)
                        .join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={grantOverride}
              className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-3"
            >
              <h4 className="font-bold text-sm text-[#0F172A]">
                Grant Grandfathered / Lifetime Override
              </h4>
              <div className="grid sm:grid-cols-2 gap-2">
                <select
                  value={ovAppId}
                  onChange={(e) => setOvAppId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <select
                  value={ovPlanId}
                  onChange={(e) => setOvPlanId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  {appPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                value={ovReason}
                onChange={(e) => setOvReason(e.target.value)}
                placeholder="Reason (required for audit log)"
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
              />
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ovLifetime}
                    onChange={(e) => setOvLifetime(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  Lifetime (no expiry)
                </label>
                {!ovLifetime && (
                  <input
                    type="date"
                    value={ovExpiry}
                    onChange={(e) => setOvExpiry(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                )}
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
              >
                Grant Private Access
              </button>
            </form>

            {detail.overrides.length > 0 && (
              <div className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-2">
                <h4 className="font-bold text-sm text-[#0F172A]">Override History</h4>
                {detail.overrides.map((o) => (
                  <div key={o.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#F1F5F9] last:border-0">
                    <div>
                      <span className="font-semibold text-[#0F172A]">{o.grantedPlanName}</span> ·{' '}
                      {o.reason} ({o.isLifetime ? 'Lifetime' : o.expiresAt ? new Date(o.expiresAt).toLocaleDateString() : 'Open'})
                    </div>
                    {o.revokedAt ? (
                      <span className="text-[#94A3B8]">Revoked</span>
                    ) : (
                      <button
                        onClick={() => void revokeOverride(o.id)}
                        className="text-[#B91C1C] font-semibold hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
