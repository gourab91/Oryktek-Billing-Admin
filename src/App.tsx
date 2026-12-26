import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  Gift,
  LayoutDashboard,
  Layers,
  LogOut,
  Puzzle,
  ScrollText,
  ShieldCheck,
  TicketPercent,
  Users,
} from 'lucide-react';
import type { AdminUserDTO } from './contracts';
import { apiRequest, getStoredToken, setStoredToken } from './lib/apiClient';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { AppsView } from './components/AppsView';
import { PlansView } from './components/PlansView';
import { AddOnsView } from './components/AddOnsView';
import { CouponsView } from './components/CouponsView';
import { CustomersView } from './components/CustomersView';
import { ReferralsView } from './components/ReferralsView';
import { AuditLogsView } from './components/AuditLogsView';

type TabKey =
  | 'overview'
  | 'apps'
  | 'plans'
  | 'addons'
  | 'coupons'
  | 'customers'
  | 'referrals'
  | 'audit';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'apps', label: 'Apps & Keys', icon: AppWindow },
  { key: 'plans', label: 'Plans & Tiers', icon: Layers },
  { key: 'addons', label: 'Add-Ons', icon: Puzzle },
  { key: 'coupons', label: 'Coupons', icon: TicketPercent },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'referrals', label: 'Referrals', icon: Gift },
  { key: 'audit', label: 'Audit Logs', icon: ScrollText },
];

export default function App() {
  const [admin, setAdmin] = useState<AdminUserDTO | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setChecking(false);
      return;
    }
    void (async () => {
      try {
        const res = await apiRequest<{ ok: boolean; admin: AdminUserDTO }>('/admin/v1/auth/me');
        setAdmin(res.admin);
      } catch {
        setStoredToken(null);
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#64748B]">
        Checking admin session...
      </div>
    );
  }

  if (!admin) {
    return <LoginView onSuccess={setAdmin} />;
  }

  const handleLogout = () => {
    setStoredToken(null);
    setAdmin(null);
  };

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#0F172A]">
      <aside className="w-64 bg-white border-r border-[#DCE1E8] flex flex-col shrink-0">
        <div className="p-5 border-b border-[#DCE1E8] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0F172A] truncate">Oryktek Billing</p>
            <p className="text-[11px] text-[#64748B] truncate">Admin Portal</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCE1E8] space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-[#0F172A] truncate">{admin.email}</p>
            <p className="text-[#64748B] uppercase tracking-wide text-[10px]">{admin.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#DCE1E8] hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 sm:p-8 max-w-6xl w-full overflow-y-auto">
        {activeTab === 'overview' && <OverviewView />}
        {activeTab === 'apps' && <AppsView />}
        {activeTab === 'plans' && <PlansView />}
        {activeTab === 'addons' && <AddOnsView />}
        {activeTab === 'coupons' && <CouponsView />}
        {activeTab === 'customers' && <CustomersView />}
        {activeTab === 'referrals' && <ReferralsView />}
        {activeTab === 'audit' && <AuditLogsView />}
      </main>
    </div>
  );
}
