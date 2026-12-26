import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { OverviewStatsDTO } from '../contracts';
import { apiRequest } from '../lib/apiClient';

export const OverviewView: React.FC = () => {
  const [stats, setStats] = useState<OverviewStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<OverviewStatsDTO>('/admin/v1/overview');
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const cards = stats
    ? [
        { label: 'Registered Apps', value: stats.totalApps },
        { label: 'Global Customers', value: stats.totalCustomers },
        { label: 'Launch / Promo Active', value: stats.activePromoSubscriptions },
        { label: 'Paid Subscriptions', value: stats.activePaidSubscriptions },
        { label: 'Private Overrides', value: stats.activeOverrides },
        { label: 'Coupons Created', value: stats.totalCoupons },
        { label: 'Coupon Redemptions', value: stats.totalRedemptions },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Overview</h2>
          <p className="text-sm text-[#64748B]">
            Live snapshot across all Oryktek apps managed by Oryktek-Billing-API.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DCE1E8] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {stats && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {cards.map((card) => (
              <div
                key={card.label}
                className="bg-white border border-[#DCE1E8] rounded-2xl p-5 space-y-1"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  {card.label}
                </p>
                <p className="text-3xl font-bold text-[#0F172A]">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DCE1E8] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE1E8]">
              <h3 className="text-base font-bold text-[#0F172A]">Recent Audit Activity</h3>
            </div>
            {stats.recentAuditLogs.length === 0 ? (
              <p className="p-5 text-sm text-[#64748B]">No admin activity logged yet.</p>
            ) : (
              <div className="divide-y divide-[#DCE1E8]">
                {stats.recentAuditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <span className="font-semibold text-[#0F172A]">{log.action}</span>
                      <span className="text-[#64748B]"> · {log.actorId}</span>
                      {log.targetId && (
                        <span className="text-[#94A3B8] font-mono text-xs"> ({log.targetId})</span>
                      )}
                    </div>
                    <span className="text-xs text-[#64748B] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
