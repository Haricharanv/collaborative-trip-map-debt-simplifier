import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXPENSE_CATEGORY_META, formatINR } from '../../utils/format.js';

export function AnalyticsCharts({ analytics, memberBalances = [] }) {
  const categoryData = (analytics?.byCategory || []).map((row) => ({
    name: EXPENSE_CATEGORY_META[row.category]?.label || row.category,
    rupees: Math.round(row.totalPaise / 100),
    color: EXPENSE_CATEGORY_META[row.category]?.color || '#38BDF8',
  }));

  const memberData = memberBalances.map((b) => ({
    name: b.user?.name?.split(' ')[0] || 'Member',
    Paid: Math.round(b.paidPaise / 100),
    Share: Math.round(b.sharePaise / 100),
  }));

  const budgetPaise = analytics?.budgetPaise || 0;
  const totalSpentPaise = analytics?.totalSpentPaise || 0;
  const plannedTotalPaise = analytics?.plannedTotalPaise || 0;
  const budgetPercent = analytics?.budgetUsedPercent ?? 0;
  const variancePaise = totalSpentPaise - plannedTotalPaise;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Budget, Planned Est & Category Breakdown */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Spend by Category</h3>
            <p className="text-xs text-slate-400">Powered by MongoDB Aggregation Pipeline</p>
          </div>
          <div className="text-right">
            <span className="font-mono text-base font-bold text-sky-300">
              {formatINR(totalSpentPaise)}
            </span>
            {budgetPaise > 0 ? (
              <p className="text-[11px] text-slate-400">of {formatINR(budgetPaise)} budget</p>
            ) : null}
          </div>
        </div>

        {/* Planned Itinerary Estimate vs Actual Spend */}
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
          <div>
            <span className="text-[11px] text-slate-400">Planned Itinerary Est.</span>
            <p className="font-mono font-semibold text-slate-100">{formatINR(plannedTotalPaise)}</p>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-slate-400">Actual vs. Plan</span>
            <p
              className={`font-mono font-semibold ${
                variancePaise <= 0 ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {variancePaise > 0 ? `+${formatINR(variancePaise)}` : formatINR(variancePaise)}
            </p>
          </div>
        </div>

        {budgetPaise > 0 ? (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  budgetPercent > 100 ? 'bg-rose-500' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.min(budgetPercent, 100)}%` }}
              />
            </div>
            <p className="mt-1 text-right text-[11px] text-slate-400">{budgetPercent}% of trip budget used</p>
          </div>
        ) : null}

        <div className="mt-4 h-44">
          {categoryData.length === 0 ? (
            <p className="pt-16 text-center text-xs text-slate-500">No expense data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 12, right: 16 }}>
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={78}
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => `₹${v.toLocaleString('en-IN')}`}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="rupees" radius={[0, 6, 6, 0]}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Paid vs Fair Share per Member */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h3 className="text-sm font-semibold text-white">Paid vs. Fair Share</h3>
        <p className="text-xs text-slate-400">
          Gap between Paid and Share determines who owes or receives money
        </p>

        <div className="mt-4 h-64">
          {memberData.length === 0 ? (
            <p className="pt-20 text-center text-xs text-slate-500">No members yet</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => `₹${v.toLocaleString('en-IN')}`}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Paid" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Share" fill="#A78BFA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
