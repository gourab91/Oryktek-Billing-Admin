import React, { useEffect, useState } from 'react';
import type { AppDTO, PlanCategoryDTO, PlanDTO } from '../contracts';
import { apiRequest, formatInrMinor } from '../lib/apiClient';

export const PlansView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [categories, setCategories] = useState<PlanCategoryDTO[]>([]);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps');
      setApps(res.apps);
      if (res.apps[0]) setSelectedAppId(res.apps[0].id);
    })();
  }, []);

  const loadCatalog = async (appId: string) => {
    setError(null);
    try {
      const [cRes, pRes] = await Promise.all([
        apiRequest<{ categories: PlanCategoryDTO[] }>(`/admin/v1/categories?appId=${appId}`),
        apiRequest<{ plans: PlanDTO[] }>(`/admin/v1/plans?appId=${appId}`),
      ]);
      setCategories(cRes.categories);
      setPlans(pRes.plans);
      const drafts: Record<string, string> = {};
      for (const p of pRes.plans) {
        const inr = p.prices.find((pr) => pr.currency === 'INR');
        drafts[p.id] = inr ? String(inr.amountMinor / 100) : '0';
      }
      setPriceDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load plans.');
    }
  };

  useEffect(() => {
    if (selectedAppId) void loadCatalog(selectedAppId);
  }, [selectedAppId]);

  const togglePlanField = async (
    plan: PlanDTO,
    field: 'isActive' | 'isVisible',
    value: boolean
  ) => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      setNotice(`Updated ${plan.name}.`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update plan.');
    }
  };

  const toggleCategoryField = async (
    cat: PlanCategoryDTO,
    field: 'isActive' | 'isVisible',
    value: boolean
  ) => {
    try {
      await apiRequest(`/admin/v1/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update category.');
    }
  };

  const saveInrPrice = async (plan: PlanDTO) => {
    const raw = Number(priceDrafts[plan.id] ?? '0');
    if (Number.isNaN(raw) || raw < 0) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/plans/${plan.id}/price`, {
        method: 'PUT',
        body: JSON.stringify({ currency: 'INR', amountMinor: Math.round(raw * 100) }),
      });
      setNotice(`Saved INR price for ${plan.name}.`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save price.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Plans &amp; Categories</h2>
          <p className="text-sm text-[#64748B]">
            Configure Free, Family, Pro (hidden at launch), INR prices, and Google Play IDs.
          </p>
        </div>
        <select
          value={selectedAppId}
          onChange={(e) => setSelectedAppId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold"
        >
          {apps.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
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

      <div className="space-y-4">
        {categories.map((cat) => {
          const catPlans = plans.filter((p) => p.categoryId === cat.id);
          return (
            <div key={cat.id} className="bg-white border border-[#DCE1E8] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE1E8] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">{cat.name}</h3>
                  <p className="text-xs text-[#64748B]">{cat.description}</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cat.isVisible}
                      onChange={(e) => void toggleCategoryField(cat, 'isVisible', e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    Visible
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cat.isActive}
                      onChange={(e) => void toggleCategoryField(cat, 'isActive', e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    Active
                  </label>
                </div>
              </div>

              <div className="divide-y divide-[#DCE1E8]">
                {catPlans.map((plan) => {
                  const inr = plan.prices.find((pr) => pr.currency === 'INR');
                  return (
                    <div key={plan.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0F172A]">{plan.name}</span>
                            {plan.planType === 'addon' && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-semibold">
                                Add-on
                              </span>
                            )}
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold">
                              {plan.billingInterval}
                            </span>
                            {plan.isFreeTier && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#15803D] font-semibold">
                                Free Forever
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-[#64748B]">
                            {plan.code}
                            {plan.googlePlayProductId
                              ? ` · Play: ${plan.googlePlayProductId} / ${plan.googlePlayBasePlanId ?? '-'}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 text-xs font-semibold">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={plan.isVisible}
                              onChange={(e) =>
                                void togglePlanField(plan, 'isVisible', e.target.checked)
                              }
                              className="accent-[#1D4ED8]"
                            />
                            Visible
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={plan.isActive}
                              onChange={(e) =>
                                void togglePlanField(plan, 'isActive', e.target.checked)
                              }
                              className="accent-[#1D4ED8]"
                            />
                            Active
                          </label>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap gap-2">
                          {plan.features.map((f) => (
                            <span
                              key={f.featureId}
                              className="text-xs px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#334155] font-medium"
                            >
                              {f.key}:{' '}
                              <strong>
                                {f.valueType === 'integer'
                                  ? f.intValue
                                  : f.boolValue
                                    ? 'ON'
                                    : 'OFF'}
                              </strong>
                            </span>
                          ))}
                        </div>

                        {!plan.isFreeTier && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[#64748B]">
                              INR ({formatInrMinor(inr?.amountMinor ?? 0)}):
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={priceDrafts[plan.id] ?? '0'}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({ ...prev, [plan.id]: e.target.value }))
                              }
                              className="w-24 px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-sm"
                            />
                            <button
                              onClick={() => void saveInrPrice(plan)}
                              className="px-3 py-1 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                            >
                              Save ₹
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
