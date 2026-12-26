import React, { useEffect, useState } from 'react';
import { Plus, Puzzle } from 'lucide-react';
import type {
  AppDTO,
  BillingInterval,
  FeatureDTO,
  FeatureMergeMode,
  FeatureValueType,
  PlanCategoryDTO,
  PlanDTO,
} from '../contracts';
import { apiRequest, formatInrMinor } from '../lib/apiClient';

export const AddOnsView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [features, setFeatures] = useState<FeatureDTO[]>([]);
  const [categories, setCategories] = useState<PlanCategoryDTO[]>([]);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Feature state
  const [featKey, setFeatKey] = useState('');
  const [featType, setFeatType] = useState<FeatureValueType>('boolean');
  const [featMerge, setFeatMerge] = useState<FeatureMergeMode>('or');
  const [featDesc, setFeatDesc] = useState('');

  // Create Add-on SKU state
  const [addonCode, setAddonCode] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonInterval, setAddonInterval] = useState<BillingInterval>('monthly');
  const [addonPriceInr, setAddonPriceInr] = useState('49');
  const [addonFeatureId, setAddonFeatureId] = useState('');
  const [addonFeatureInt, setAddonFeatureInt] = useState('1');
  const [addonBasePlanIds, setAddonBasePlanIds] = useState<string[]>([]);
  const [editingAddon, setEditingAddon] = useState<PlanDTO | null>(null);
  const [editBasePlanIds, setEditBasePlanIds] = useState<string[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps');
        setApps(res.apps);
        if (res.apps[0]) setSelectedAppId(res.apps[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load apps.');
      }
    })();
  }, []);

  const loadData = async (appId: string) => {
    setError(null);
    try {
      const [fRes, cRes, pRes] = await Promise.all([
        apiRequest<{ features: FeatureDTO[] }>(`/admin/v1/features?appId=${appId}`),
        apiRequest<{ categories: PlanCategoryDTO[] }>(`/admin/v1/categories?appId=${appId}`),
        apiRequest<{ plans: PlanDTO[] }>(`/admin/v1/plans?appId=${appId}`),
      ]);
      setFeatures(fRes.features);
      setCategories(cRes.categories);
      setPlans(pRes.plans);
      if (!addonFeatureId && fRes.features[0]) setAddonFeatureId(fRes.features[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load add-ons.');
    }
  };

  useEffect(() => {
    if (selectedAppId) void loadData(selectedAppId);
  }, [selectedAppId]);

  const basePlans = plans.filter((p) => p.planType === 'base');
  const addonPlans = plans.filter((p) => p.planType === 'addon');

  const toggleId = (list: string[], setter: (next: string[]) => void, id: string) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleCreateFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ feature: FeatureDTO }>('/admin/v1/features', {
        method: 'POST',
        body: JSON.stringify({
          appId: selectedAppId,
          key: featKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
          valueType: featType,
          mergeMode: featType === 'boolean' ? 'or' : featMerge,
          description: featDesc.trim(),
        }),
      });
      setFeatKey('');
      setFeatDesc('');
      setAddonFeatureId(res.feature.id);
      setNotice(`Feature "${res.feature.key}" created.`);
      await loadData(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create feature.');
    }
  };

  const ensureAddonsCategory = async (): Promise<string> => {
    const existing = categories.find((c) => c.slug === 'addons');
    if (existing) return existing.id;
    const res = await apiRequest<{ category: PlanCategoryDTO }>('/admin/v1/categories', {
      method: 'POST',
      body: JSON.stringify({
        appId: selectedAppId,
        slug: 'addons',
        name: 'Add-Ons',
        description: 'Optional standalone subscription add-on features.',
        sortOrder: 99,
        isVisible: false,
        isActive: true,
      }),
    });
    return res.category.id;
  };

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    setError(null);
    setNotice(null);
    try {
      const categoryId = await ensureAddonsCategory();
      const createdRes = await apiRequest<{ plan: PlanDTO }>('/admin/v1/plans', {
        method: 'POST',
        body: JSON.stringify({
          appId: selectedAppId,
          categoryId,
          code: addonCode.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
          name: addonName.trim(),
          planType: 'addon',
          billingInterval: addonInterval,
          amountMinor: Math.round(Number(addonPriceInr || 0) * 100),
          currency: 'INR',
          isFreeTier: false,
          isVisible: false, // Backend-ready by default until ready to launch
          isActive: true,
          eligibleBasePlanIds: addonBasePlanIds.length > 0 ? addonBasePlanIds : null,
        }),
      });

      const selectedFeat = features.find((f) => f.id === addonFeatureId);
      if (selectedFeat) {
        await apiRequest(`/admin/v1/plans/${createdRes.plan.id}/features`, {
          method: 'PUT',
          body: JSON.stringify({
            assignments: [
              {
                featureId: selectedFeat.id,
                boolValue: selectedFeat.valueType === 'boolean' ? true : null,
                intValue: selectedFeat.valueType === 'integer' ? Number(addonFeatureInt || 1) : null,
              },
            ],
          }),
        });
      }

      setAddonCode('');
      setAddonName('');
      setAddonBasePlanIds([]);
      setNotice('Add-on subscription created (hidden from app UI until you toggle it Visible).');
      await loadData(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create add-on.');
    }
  };

  const saveEditEligibleBasePlans = async () => {
    if (!editingAddon) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/plans/${editingAddon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          eligibleBasePlanIds: editBasePlanIds.length > 0 ? editBasePlanIds : null,
        }),
      });
      setNotice(`Updated eligible base plans for ${editingAddon.name}.`);
      setEditingAddon(null);
      await loadData(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update eligible plans.');
    }
  };

  const toggleAddonField = async (addon: PlanDTO, field: 'isVisible' | 'isActive', value: boolean) => {
    try {
      await apiRequest(`/admin/v1/plans/${addon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      await loadData(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update add-on.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Add-On Features</h2>
          <p className="text-sm text-[#64748B]">
            Define standalone subscription add-ons (e.g., Adult Site Blocking, App Usage Timer) and choose which base plans are eligible. Subscriptions only.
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

      {/* 1. Create Feature Flag */}
      <form
        onSubmit={handleCreateFeature}
        className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-5 h-5 text-[#1D4ED8]" />
          <h3 className="text-base font-bold text-[#0F172A]">Step 1: Register Feature Key</h3>
        </div>
        <div className="grid sm:grid-cols-4 gap-3">
          <input
            required
            value={featKey}
            onChange={(e) => setFeatKey(e.target.value)}
            placeholder="e.g. adult_site_blocking"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm font-mono"
          />
          <select
            value={featType}
            onChange={(e) => {
              const t = e.target.value as FeatureValueType;
              setFeatType(t);
              setFeatMerge(t === 'integer' ? 'max' : 'or');
            }}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="boolean">Boolean (ON/OFF)</option>
            <option value="integer">Integer Limit</option>
          </select>
          <select
            disabled={featType === 'boolean'}
            value={featType === 'boolean' ? 'or' : featMerge}
            onChange={(e) => setFeatMerge(e.target.value as FeatureMergeMode)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white disabled:opacity-60"
          >
            <option value="or">Merge: OR (boolean)</option>
            <option value="max">Merge: MAX (highest cap)</option>
            <option value="sum">Merge: SUM (additive pack)</option>
          </select>
          <input
            value={featDesc}
            onChange={(e) => setFeatDesc(e.target.value)}
            placeholder="Short description"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer"
        >
          Add Feature
        </button>
      </form>

      {/* 2. Create Add-On Subscription */}
      <form
        onSubmit={handleCreateAddon}
        className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Puzzle className="w-5 h-5 text-[#1D4ED8]" />
          <h3 className="text-base font-bold text-[#0F172A]">Step 2: Create Add-On Subscription</h3>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <input
            required
            value={addonCode}
            onChange={(e) => setAddonCode(e.target.value)}
            placeholder="Code (e.g. addon_adult_block_monthly)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm font-mono"
          />
          <input
            required
            value={addonName}
            onChange={(e) => setAddonName(e.target.value)}
            placeholder="Add-on Name"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <select
            value={addonInterval}
            onChange={(e) => setAddonInterval(e.target.value as BillingInterval)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="monthly">Monthly Subscription</option>
            <option value="yearly">Yearly Subscription</option>
          </select>
          <input
            type="number"
            min="1"
            value={addonPriceInr}
            onChange={(e) => setAddonPriceInr(e.target.value)}
            placeholder="INR Price (₹)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-[#475569]">Grants Feature</label>
            <div className="flex gap-2">
              <select
                value={addonFeatureId}
                onChange={(e) => setAddonFeatureId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                {features.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.key} ({f.valueType})
                  </option>
                ))}
              </select>
              {features.find((f) => f.id === addonFeatureId)?.valueType === 'integer' && (
                <input
                  type="number"
                  min="1"
                  value={addonFeatureInt}
                  onChange={(e) => setAddonFeatureInt(e.target.value)}
                  className="w-24 px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-[#475569]">
              Eligible Base Plans (leave unchecked for all)
            </label>
            <div className="flex flex-wrap gap-2 text-xs">
              {basePlans.map((bp) => (
                <label
                  key={bp.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={addonBasePlanIds.includes(bp.id)}
                    onChange={() => toggleId(addonBasePlanIds, setAddonBasePlanIds, bp.id)}
                    className="accent-[#1D4ED8]"
                  />
                  {bp.name}
                </label>
              ))}
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer"
        >
          Create Add-On (Backend Ready)
        </button>
      </form>

      {/* 3. Existing Add-Ons List */}
      <div className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-[#0F172A]">Configured Add-Ons ({addonPlans.length})</h3>
        {addonPlans.length === 0 ? (
          <p className="text-sm text-[#64748B]">
            No add-on subscriptions created yet. Add one above whenever you are ready to launch features like Adult Site Blocking or App Usage Timer.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE1E8]">
            {addonPlans.map((addon) => {
              const inr = addon.prices.find((p) => p.currency === 'INR');
              const eligibleLabel =
                addon.eligibleBasePlanIds && addon.eligibleBasePlanIds.length > 0
                  ? addon.eligibleBasePlanIds
                      .map((id) => basePlans.find((bp) => bp.id === id)?.name || id)
                      .join(', ')
                  : 'All base plans';
              return (
                <div key={addon.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0F172A]">{addon.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-semibold">
                        Add-on · {addon.billingInterval}
                      </span>
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {formatInrMinor(inr?.amountMinor ?? 0)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      <span className="font-mono">{addon.code}</span> · Eligible for:{' '}
                      <strong>{eligibleLabel}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-semibold">
                    <button
                      onClick={() => {
                        setEditingAddon(addon);
                        setEditBasePlanIds(addon.eligibleBasePlanIds ? [...addon.eligibleBasePlanIds] : []);
                      }}
                      className="text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Edit Eligibility
                    </button>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addon.isVisible}
                        onChange={(e) => void toggleAddonField(addon, 'isVisible', e.target.checked)}
                        className="accent-[#1D4ED8]"
                      />
                      Visible
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addon.isActive}
                        onChange={(e) => void toggleAddonField(addon, 'isActive', e.target.checked)}
                        className="accent-[#1D4ED8]"
                      />
                      Active
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editingAddon && (
        <div className="bg-white border-2 border-[#1D4ED8] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#0F172A]">
              Eligible Base Plans for {editingAddon.name}
            </h3>
            <button
              onClick={() => setEditingAddon(null)}
              className="text-xs font-semibold text-[#64748B] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {basePlans.map((bp) => (
              <label
                key={bp.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={editBasePlanIds.includes(bp.id)}
                  onChange={() => toggleId(editBasePlanIds, setEditBasePlanIds, bp.id)}
                  className="accent-[#1D4ED8]"
                />
                {bp.name}
              </label>
            ))}
          </div>
          <button
            onClick={() => void saveEditEligibleBasePlans()}
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
          >
            Save Eligible Plans
          </button>
        </div>
      )}
    </div>
  );
};
