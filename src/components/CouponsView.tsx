import React, { useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type {
  AppDTO,
  BillingInterval,
  CouponAppliesToCycle,
  CouponAudienceType,
  CouponDiscountType,
  CouponDTO,
  CouponRedemptionDTO,
  PlanDTO,
} from '../contracts';
import { apiRequest, formatInrMinor } from '../lib/apiClient';

export const CouponsView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [redemptions, setRedemptions] = useState<{ code: string; list: CouponRedemptionDTO[] } | null>(null);
  const [editingCoupon, setEditingCoupon] = useState<CouponDTO | null>(null);
  const [editIntervals, setEditIntervals] = useState<BillingInterval[]>([]);
  const [editPlanIds, setEditPlanIds] = useState<string[]>([]);
  const [editAutoApply, setEditAutoApply] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('percent');
  const [discountPercent, setDiscountPercent] = useState('20');
  const [discountAmountInr, setDiscountAmountInr] = useState('100');
  const [freeDurationDays, setFreeDurationDays] = useState('30');
  const [appliesToCycle, setAppliesToCycle] = useState<CouponAppliesToCycle>('initial_only');
  const [audienceType, setAudienceType] = useState<CouponAudienceType>('unlimited');
  const [maxRedemptions, setMaxRedemptions] = useState('100');
  const [assignedEmail, setAssignedEmail] = useState('');
  const [appId, setAppId] = useState('');
  const [eligibleIntervals, setEligibleIntervals] = useState<BillingInterval[]>([]);
  const [eligiblePlanIds, setEligiblePlanIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState('');
  const [playOfferId, setPlayOfferId] = useState('');
  const [isAutoApply, setIsAutoApply] = useState(false);

  const load = async () => {
    try {
      const [aRes, cRes, pRes] = await Promise.all([
        apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps'),
        apiRequest<{ coupons: CouponDTO[] }>('/admin/v1/coupons'),
        apiRequest<{ plans: PlanDTO[] }>('/admin/v1/plans'),
      ]);
      setApps(aRes.apps);
      setCoupons(cRes.coupons);
      setPlans(pRes.plans);
      if (!appId && aRes.apps[0]) setAppId(aRes.apps[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coupons.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const isFullFreeSelection =
    discountType === 'free_duration' ||
    discountType === 'free_lifetime' ||
    (discountType === 'percent' && Number(discountPercent) >= 100);

  const selectablePlans = plans.filter((p) => !p.isFreeTier && (!appId || p.appId === appId));

  const toggleInterval = (
    list: BillingInterval[],
    setter: (next: BillingInterval[]) => void,
    interval: BillingInterval
  ) => {
    setter(list.includes(interval) ? list.filter((i) => i !== interval) : [...list, interval]);
  };

  const togglePlanId = (
    list: string[],
    setter: (next: string[]) => void,
    planId: string
  ) => {
    setter(list.includes(planId) ? list.filter((id) => id !== planId) : [...list, planId]);
  };

  // Auto-clear selected plan IDs when switching apps so stale IDs from another app are not submitted
  useEffect(() => {
    setEligiblePlanIds((prev) =>
      prev.filter((id) => {
        const p = plans.find((pl) => pl.id === id);
        return p ? !appId || p.appId === appId : false;
      })
    );
  }, [appId, plans]);

  // Auto-remove yearly interval/plans if user switches to a 100% / free coupon
  useEffect(() => {
    if (!isFullFreeSelection) return;
    setEligibleIntervals((prev) => prev.filter((i) => i !== 'yearly'));
    setEligiblePlanIds((prev) =>
      prev.filter((id) => {
        const p = plans.find((pl) => pl.id === id);
        return p ? p.billingInterval !== 'yearly' : true;
      })
    );
  }, [isFullFreeSelection, plans]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/admin/v1/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          discountType,
          discountPercent: discountType === 'percent' ? Number(discountPercent) : null,
          discountValueMinor:
            discountType === 'fixed' ? Math.round(Number(discountAmountInr) * 100) : null,
          freeDurationDays:
            discountType === 'free_duration' ? Number(freeDurationDays) : null,
          appliesToCycle,
          audienceType,
          maxRedemptions: audienceType === 'first_n' ? Number(maxRedemptions) : null,
          assignedCustomerEmail: audienceType === 'single_user' ? assignedEmail.trim() : null,
          appId: appId || null,
          eligibleIntervals: eligibleIntervals.length > 0 ? eligibleIntervals : null,
          eligiblePlanIds: eligiblePlanIds.length > 0 ? eligiblePlanIds : null,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          googlePlayOfferId: playOfferId.trim() || null,
          isAutoApply,
          isPublic: discountType !== 'free_lifetime',
          currency: 'INR',
        }),
      });
      setCode('');
      setName('');
      setAssignedEmail('');
      setEligibleIntervals([]);
      setEligiblePlanIds([]);
      setExpiresAt('');
      setPlayOfferId('');
      setIsAutoApply(false);
      setNotice('Coupon created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create coupon.');
    }
  };

  const openEditEligibility = (coupon: CouponDTO) => {
    setError(null);
    setNotice(null);
    setEditingCoupon(coupon);
    setEditIntervals(coupon.eligibleIntervals ? [...coupon.eligibleIntervals] : []);
    setEditPlanIds(coupon.eligiblePlanIds ? [...coupon.eligiblePlanIds] : []);
    setEditAutoApply(coupon.isAutoApply);
  };

  const saveEditEligibility = async () => {
    if (!editingCoupon) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/coupons/${editingCoupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          eligibleIntervals: editIntervals.length > 0 ? editIntervals : null,
          eligiblePlanIds: editPlanIds.length > 0 ? editPlanIds : null,
          isAutoApply: editAutoApply,
        }),
      });
      setNotice(`Updated eligibility for ${editingCoupon.code}.`);
      setEditingCoupon(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update coupon eligibility.');
    }
  };

  const toggleActive = async (coupon: CouponDTO) => {
    setError(null);
    try {
      await apiRequest(`/admin/v1/coupons/${coupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update coupon.');
    }
  };

  const viewRedemptions = async (coupon: CouponDTO) => {
    try {
      const res = await apiRequest<{ redemptions: CouponRedemptionDTO[] }>(
        `/admin/v1/coupons/${coupon.id}/redemptions`
      );
      setRedemptions({ code: coupon.code, list: res.redemptions });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load redemptions.');
    }
  };

  const formatDiscount = (c: CouponDTO) => {
    if (c.discountType === 'free_lifetime') return '100% Free (Lifetime · Private)';
    if (c.discountType === 'free_duration') return `100% Free (${c.freeDurationDays ?? 30} days)`;
    if (c.discountType === 'percent') return `${c.discountPercent ?? 0}% OFF`;
    return `${formatInrMinor(c.discountValueMinor ?? 0, c.currency ?? 'INR')} OFF`;
  };

  const formatEligibility = (c: CouponDTO) => {
    const parts: string[] = [];
    if (c.eligibleIntervals?.length) {
      parts.push(c.eligibleIntervals.join(', '));
    }
    if (c.eligiblePlanIds?.length) {
      const names = c.eligiblePlanIds
        .map((id) => plans.find((p) => p.id === id)?.name || id)
        .join(', ');
      parts.push(names);
    }
    return parts.length > 0 ? parts.join(' · ') : 'All eligible plans';
  };

  const isEditingFullFree =
    editingCoupon !== null &&
    (editingCoupon.discountType === 'free_duration' ||
      editingCoupon.discountType === 'free_lifetime' ||
      (editingCoupon.discountType === 'percent' && (editingCoupon.discountPercent ?? 0) >= 100));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F172A]">Coupons</h2>
        <p className="text-sm text-[#64748B]">
          Fixed, percent, timed-free, and private lifetime coupons. Strictly one coupon per purchase. 100% free coupons cannot apply to yearly plans.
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
        onSubmit={handleCreate}
        className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-5 h-5 text-[#1D4ED8]" />
          <h3 className="text-base font-bold text-[#0F172A]">Create Coupon</h3>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code (e.g. FAMILY20)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm uppercase font-mono"
          />
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Friendly Name"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <select
            value={appId}
            onChange={(e) => {
              setAppId(e.target.value);
              setEligiblePlanIds([]);
            }}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="">All Oryktek Apps</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as CouponDiscountType)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed Amount (INR)</option>
            <option value="free_duration">100% Free (Duration)</option>
            <option value="free_lifetime">100% Free (Private Lifetime)</option>
          </select>

          {discountType === 'percent' && (
            <input
              type="number"
              min="1"
              max="100"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              placeholder="% off"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          )}
          {discountType === 'fixed' && (
            <input
              type="number"
              min="1"
              value={discountAmountInr}
              onChange={(e) => setDiscountAmountInr(e.target.value)}
              placeholder="Amount in ₹"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          )}
          {discountType === 'free_duration' && (
            <input
              type="number"
              min="1"
              value={freeDurationDays}
              onChange={(e) => setFreeDurationDays(e.target.value)}
              placeholder="Free days"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          )}
          {discountType === 'free_lifetime' && (
            <div className="px-3 py-2 rounded-xl bg-[#FEF2F2] text-xs text-[#B91C1C] font-semibold flex items-center">
              Private only (never public)
            </div>
          )}

          <select
            value={appliesToCycle}
            onChange={(e) => setAppliesToCycle(e.target.value as CouponAppliesToCycle)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="initial_only">Initial Purchase Only</option>
            <option value="recurring_only">Recurring Renewals Only</option>
            <option value="both">Both Initial &amp; Recurring</option>
          </select>

          <select
            value={audienceType}
            onChange={(e) => setAudienceType(e.target.value as CouponAudienceType)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="unlimited">Unlimited Customers</option>
            <option value="first_n">First N Customers</option>
            <option value="single_user">Single Specific Email</option>
          </select>
        </div>

        {/* Eligible Intervals & Plans */}
        <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#DCE1E8]">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
              Eligible Billing Intervals
            </p>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eligibleIntervals.includes('monthly')}
                  onChange={() =>
                    toggleInterval(eligibleIntervals, setEligibleIntervals, 'monthly')
                  }
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
                Monthly
              </label>
              <label
                className={`inline-flex items-center gap-2 ${
                  isFullFreeSelection ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isFullFreeSelection}
                  checked={eligibleIntervals.includes('yearly')}
                  onChange={() =>
                    toggleInterval(eligibleIntervals, setEligibleIntervals, 'yearly')
                  }
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
                Yearly
              </label>
            </div>
            {isFullFreeSelection && (
              <p className="text-[11px] font-semibold text-[#B45309]">
                100% free coupons are restricted from yearly plans.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
              Eligible Plans (leave unchecked for all)
            </p>
            <div className="flex flex-wrap gap-3 text-xs">
              {selectablePlans.map((p) => {
                const blockedYearly = isFullFreeSelection && p.billingInterval === 'yearly';
                return (
                  <label
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-white ${
                      blockedYearly
                        ? 'opacity-45 border-[#E2E8F0] cursor-not-allowed'
                        : 'border-[#CBD5E1] cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={blockedYearly}
                      checked={eligiblePlanIds.includes(p.id)}
                      onChange={() => togglePlanId(eligiblePlanIds, setEligiblePlanIds, p.id)}
                      className="accent-[#1D4ED8]"
                    />
                    <span className="font-semibold text-[#0F172A]">{p.name}</span>
                    <span className="text-[10px] text-[#64748B] capitalize">
                      {p.billingInterval}
                    </span>
                    {p.planType === 'addon' && (
                      <span className="text-[10px] text-[#B45309] font-bold">Add-on</span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {audienceType === 'first_n' && (
            <input
              type="number"
              min="1"
              value={maxRedemptions}
              onChange={(e) => setMaxRedemptions(e.target.value)}
              placeholder="Max total uses (N)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          )}
          {audienceType === 'single_user' && (
            <input
              type="email"
              required
              value={assignedEmail}
              onChange={(e) => setAssignedEmail(e.target.value)}
              placeholder="Assigned customer email"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          )}
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            title="Optional expiry date"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <input
            type="text"
            value={playOfferId}
            onChange={(e) => setPlayOfferId(e.target.value)}
            placeholder="Google Play Offer ID (optional)"
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={isAutoApply}
              onChange={(e) => setIsAutoApply(e.target.checked)}
              className="w-4 h-4 accent-[#1D4ED8]"
            />
            Auto-apply eligible promo (shows pre-applied in Subscribe dialog)
          </label>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer"
          >
            Create Coupon
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#DCE1E8] rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F8FAFC] border-b border-[#DCE1E8] text-xs uppercase text-[#64748B]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Eligible Plans</th>
              <th className="px-4 py-3">Cycle</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE1E8]">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-mono font-bold text-[#0F172A]">{c.code}</p>
                  <p className="text-xs text-[#64748B]">{c.name}</p>
                  {c.isAutoApply && (
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                      Auto-apply
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-medium text-[#0F172A]">{formatDiscount(c)}</td>
                <td className="px-4 py-3 text-xs text-[#334155] max-w-[200px]">
                  {formatEligibility(c)}
                </td>
                <td className="px-4 py-3 text-xs text-[#475569]">{c.appliesToCycle}</td>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {c.audienceType === 'first_n'
                    ? `${c.redemptionsCount} / ${c.maxRedemptions}`
                    : c.audienceType === 'single_user'
                      ? c.assignedCustomerEmail || 'Single user'
                      : `${c.redemptionsCount} (unlimited)`}
                </td>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'Never'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      c.isActive
                        ? 'bg-[#F0FDF4] text-[#15803D]'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                  <button
                    onClick={() => openEditEligibility(c)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Plans
                  </button>
                  <button
                    onClick={() => void viewRedemptions(c)}
                    className="text-xs font-semibold text-[#475569] hover:underline cursor-pointer"
                  >
                    Ledger
                  </button>
                  <button
                    onClick={() => void toggleActive(c)}
                    className="text-xs font-semibold text-[#334155] hover:underline cursor-pointer"
                  >
                    {c.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingCoupon && (
        <div className="bg-white border-2 border-[#1D4ED8] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#0F172A]">
              Edit Eligible Plans: <span className="font-mono">{editingCoupon.code}</span>
            </h3>
            <button
              onClick={() => setEditingCoupon(null)}
              className="text-xs font-semibold text-[#64748B] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-[#475569]">Intervals</p>
              <div className="flex gap-4 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIntervals.includes('monthly')}
                    onChange={() => toggleInterval(editIntervals, setEditIntervals, 'monthly')}
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  Monthly
                </label>
                <label
                  className={`inline-flex items-center gap-2 ${
                    isEditingFullFree ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={isEditingFullFree}
                    checked={editIntervals.includes('yearly')}
                    onChange={() => toggleInterval(editIntervals, setEditIntervals, 'yearly')}
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  Yearly
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-[#475569]">Plans</p>
              <div className="flex flex-wrap gap-2 text-xs">
                {plans
                  .filter((p) => !p.isFreeTier && (!editingCoupon.appId || p.appId === editingCoupon.appId))
                  .map((p) => {
                    const blockedYearly = isEditingFullFree && p.billingInterval === 'yearly';
                    return (
                      <label
                        key={p.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-[#F8FAFC] ${
                          blockedYearly
                            ? 'opacity-45 border-[#E2E8F0] cursor-not-allowed'
                            : 'border-[#CBD5E1] cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={blockedYearly}
                          checked={editPlanIds.includes(p.id)}
                          onChange={() => togglePlanId(editPlanIds, setEditPlanIds, p.id)}
                          className="accent-[#1D4ED8]"
                        />
                        {p.name}
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={editAutoApply}
              onChange={(e) => setEditAutoApply(e.target.checked)}
              className="w-4 h-4 accent-[#1D4ED8]"
            />
            Auto-apply eligible promo
          </label>
          <div>
            <button
              onClick={() => void saveEditEligibility()}
              className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              Save Eligibility
            </button>
          </div>
        </div>
      )}

      {redemptions && (
        <div className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#0F172A]">
              Redemption Ledger: <span className="font-mono">{redemptions.code}</span>
            </h3>
            <button
              onClick={() => setRedemptions(null)}
              className="text-xs font-semibold text-[#64748B] cursor-pointer"
            >
              Close
            </button>
          </div>
          {redemptions.list.length === 0 ? (
            <p className="text-sm text-[#64748B]">No redemptions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#DCE1E8] text-sm">
              {redemptions.list.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-semibold">{r.customerEmail}</span>
                    <span className="text-xs text-[#64748B]">
                      {' '}
                      · Cycle #{r.billingCycleNumber} · {r.status}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
