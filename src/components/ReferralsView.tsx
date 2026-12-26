import React, { useEffect, useState } from 'react';
import type { AppDTO, CouponAppliesToCycle, ReferralRuleDTO } from '../contracts';
import { apiRequest } from '../lib/apiClient';

export const ReferralsView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [rule, setRule] = useState<ReferralRuleDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps');
      setApps(res.apps);
      if (res.apps[0]) setSelectedAppId(res.apps[0].id);
    })();
  }, []);

  useEffect(() => {
    if (!selectedAppId) return;
    setError(null);
    void (async () => {
      try {
        const res = await apiRequest<{ rule: ReferralRuleDTO }>(
          `/admin/v1/apps/${selectedAppId}/referral-rule`
        );
        setRule(res.rule);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load referral rule.');
      }
    })();
  }, [selectedAppId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rule) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/apps/${selectedAppId}/referral-rule`, {
        method: 'PUT',
        body: JSON.stringify(rule),
      });
      setNotice('Referral rule saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save referral rule.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Referral Rules</h2>
          <p className="text-sm text-[#64748B]">
            Stay OFF during the initial 100% launch promo. Rewards are issued immediately and never revoked on refund.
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

      {rule && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#DCE1E8] rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={rule.isEnabled}
              onChange={(e) => setRule({ ...rule, isEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#1D4ED8]"
            />
            Enable Referral Rewards for this app
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#475569]">Reward App</label>
              <select
                value={rule.rewardAppId}
                onChange={(e) => setRule({ ...rule, rewardAppId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#475569]">Reward Type</label>
              <select
                value={rule.rewardDiscountType}
                onChange={(e) =>
                  setRule({
                    ...rule,
                    rewardDiscountType: e.target.value as 'fixed' | 'percent' | 'free_duration',
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="free_duration">Free Duration (Days)</option>
                <option value="percent">Percent Discount (%)</option>
                <option value="fixed">Fixed Discount (INR)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#475569]">Applies To Cycle</label>
              <select
                value={rule.rewardAppliesToCycle}
                onChange={(e) =>
                  setRule({
                    ...rule,
                    rewardAppliesToCycle: e.target.value as CouponAppliesToCycle,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="initial_only">Initial Purchase Only</option>
                <option value="recurring_only">Recurring Only</option>
                <option value="both">Both</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#475569]">
                Reward Coupon Expiry (days, blank = never)
              </label>
              <input
                type="number"
                min="1"
                value={rule.rewardExpiryDays ?? ''}
                onChange={(e) =>
                  setRule({
                    ...rule,
                    rewardExpiryDays: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
              />
            </div>

            {rule.rewardDiscountType === 'free_duration' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#475569]">Free Days</label>
                <input
                  type="number"
                  min="1"
                  value={rule.rewardFreeDays ?? 30}
                  onChange={(e) => setRule({ ...rule, rewardFreeDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
            )}

            {rule.rewardDiscountType === 'percent' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#475569]">Percent (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={rule.rewardPercent ?? 100}
                  onChange={(e) => setRule({ ...rule, rewardPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
            )}

            {rule.rewardDiscountType === 'fixed' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#475569]">Fixed Amount (paise)</label>
                <input
                  type="number"
                  min="100"
                  value={rule.rewardValueMinor ?? 5000}
                  onChange={(e) => setRule({ ...rule, rewardValueMinor: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer"
          >
            Save Referral Rules
          </button>
        </form>
      )}
    </div>
  );
};
