import React, { useEffect, useState } from 'react';
import type { AuditLogDTO } from '../contracts';
import { apiRequest } from '../lib/apiClient';

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiRequest<{ logs: AuditLogDTO[] }>('/admin/v1/audit-logs');
        setLogs(res.logs);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F172A]">Audit Logs</h2>
        <p className="text-sm text-[#64748B]">
          Read-only record of sensitive actions (promo changes, overrides, coupon edits, API keys).
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#DCE1E8] rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F8FAFC] border-b border-[#DCE1E8] text-xs uppercase text-[#64748B]">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE1E8]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-[#334155]">
                  {l.actorId} <span className="text-[#94A3B8]">({l.actorType})</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A]">
                  {l.action}
                </td>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {l.targetType}
                  {l.targetId ? `:${l.targetId.slice(0, 8)}` : ''}
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#64748B] max-w-xs truncate">
                  {l.metadata ? JSON.stringify(l.metadata) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
