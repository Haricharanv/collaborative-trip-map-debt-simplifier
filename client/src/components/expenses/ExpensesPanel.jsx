import { useMemo, useState } from 'react';
import { Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORY_META, formatINR } from '../../utils/format.js';
import { DebtGraphView } from './DebtGraphView.jsx';
import { AnalyticsCharts } from './AnalyticsCharts.jsx';

export function ExpensesPanel({
  tripTitle,
  expenses,
  settlementSummary,
  analytics,
  onOpenAddExpense,
  onEditExpense,
  onSettleUp,
  onDeleteExpense,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
      if (!q) return true;
      const payerName = exp.paidBy?.name?.toLowerCase() || '';
      return exp.title.toLowerCase().includes(q) || payerName.includes(q);
    });
  }, [expenses, search, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Minimum Cash Flow Simplifier */}
      <DebtGraphView
        tripTitle={tripTitle}
        summary={settlementSummary}
        totalSpentPaise={analytics?.totalSpentPaise || 0}
        onSettleUp={onSettleUp}
      />

      {/* MongoDB Aggregation Charts */}
      <AnalyticsCharts
        analytics={analytics}
        memberBalances={settlementSummary?.memberBalances || []}
      />

      {/* Expense Ledger Feed */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-800 p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Trip Expense Ledger</h3>
            <p className="text-xs text-slate-400">
              {filteredExpenses.length} of {expenses.length} entries shown
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddExpense}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 self-start sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Expense</span>
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col gap-2.5 border-b border-slate-800/80 bg-slate-950/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expense or payer..."
              aria-label="Filter expenses"
              className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['all', 'stay', 'food', 'transport', 'tickets', 'other', 'settlement'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                  categoryFilter === cat
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-800/80">
          {filteredExpenses.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              <Receipt className="mx-auto h-7 w-7 text-slate-600" aria-hidden="true" />
              <p className="mt-2">
                {expenses.length === 0
                  ? 'No expenses logged yet. Click "Add Expense" to start splitting.'
                  : 'No expenses match your current filter.'}
              </p>
            </div>
          ) : (
            filteredExpenses.map((exp) => {
              const catMeta = EXPENSE_CATEGORY_META[exp.category] || EXPENSE_CATEGORY_META.other;
              return (
                <div
                  key={exp._id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-800/30"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950"
                      style={{ backgroundColor: exp.paidBy?.avatarColor || '#38BDF8' }}
                    >
                      {exp.paidBy?.name?.charAt(0) || '?'}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{exp.title}</span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-950"
                          style={{ backgroundColor: catMeta.color }}
                        >
                          {exp.isSettlement ? 'Settlement' : catMeta.label}
                        </span>
                        {!exp.isSettlement ? (
                          <span className="rounded-md border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {exp.splitType}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1 text-xs text-slate-400">
                        Paid by{' '}
                        <strong className="text-slate-200">{exp.paidBy?.name || 'Member'}</strong> ·{' '}
                        {exp.isSettlement
                          ? `Settled with ${exp.splits?.[0]?.user?.name || 'Member'}`
                          : `Split among ${exp.splits?.length || 0} members`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <span className="font-mono text-base font-bold text-slate-100 mr-1">
                      {formatINR(exp.amountPaise)}
                    </span>
                    {!exp.isSettlement ? (
                      <button
                        type="button"
                        onClick={() => onEditExpense(exp)}
                        aria-label={`Edit ${exp.title}`}
                        className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-400 hover:border-sky-500/40 hover:text-sky-300"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp._id)}
                      aria-label={`Delete ${exp.title}`}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
