import { useEffect, useMemo, useState } from 'react';
import { ModalDialog } from '../common/ModalDialog.jsx';
import { formatINR } from '../../utils/format.js';

export function AddExpenseModal({
  open,
  onClose,
  members,
  currentUserId,
  editingExpense,
  onCreateExpense,
  onUpdateExpense,
}) {
  const isEditing = Boolean(editingExpense);
  const memberUsers = useMemo(
    () => members.map((m) => m.user).filter(Boolean),
    [members]
  );

  const [title, setTitle] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [category, setCategory] = useState('food');
  const [paidBy, setPaidBy] = useState('');
  const [splitType, setSplitType] = useState('equal');
  const [selectedIds, setSelectedIds] = useState([]);
  const [exactMap, setExactMap] = useState({});
  const [percentMap, setPercentMap] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    const allIds = memberUsers.map((u) => u._id);

    if (editingExpense) {
      setTitle(editingExpense.title || '');
      setAmountRupees(String((editingExpense.amountPaise || 0) / 100));
      setCategory(editingExpense.category === 'settlement' ? 'other' : editingExpense.category || 'other');
      setPaidBy(editingExpense.paidBy?._id || editingExpense.paidBy || allIds[0] || '');
      setSplitType(editingExpense.splitType || 'equal');

      const splitById = new Map(
        (editingExpense.splits || []).map((s) => [(s.user?._id || s.user).toString(), s.amountPaise])
      );
      setSelectedIds([...splitById.keys()]);

      const nextExact = {};
      const nextPct = {};
      const total = editingExpense.amountPaise || 1;
      for (const id of allIds) {
        const share = splitById.get(id) || 0;
        nextExact[id] = share > 0 ? String(share / 100) : '0';
        nextPct[id] = ((share / total) * 100).toFixed(1);
      }
      setExactMap(nextExact);
      setPercentMap(nextPct);
      return;
    }

    setTitle('');
    setAmountRupees('');
    setCategory('food');
    setSplitType('equal');
    setPaidBy(currentUserId || allIds[0] || '');
    setSelectedIds(allIds);

    const evenPct = allIds.length > 0 ? (100 / allIds.length).toFixed(2) : '0';
    const nextExact = {};
    const nextPct = {};
    for (const id of allIds) {
      nextExact[id] = '';
      nextPct[id] = evenPct;
    }
    setExactMap(nextExact);
    setPercentMap(nextPct);
  }, [open, editingExpense, memberUsers, currentUserId]);

  const totalNum = Number(amountRupees) || 0;
  const exactSum = memberUsers.reduce((acc, u) => acc + (Number(exactMap[u._id]) || 0), 0);
  const percentSum = memberUsers.reduce((acc, u) => acc + (Number(percentMap[u._id]) || 0), 0);

  const toggleParticipant = (uid) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    let participants = [];
    if (splitType === 'equal') {
      if (selectedIds.length === 0) {
        setError('Select at least one person to split equally.');
        return;
      }
      participants = selectedIds;
    } else if (splitType === 'exact') {
      participants = memberUsers.map((u) => ({
        user: u._id,
        amountRupees: Number(exactMap[u._id]) || 0,
      }));
    } else {
      participants = memberUsers.map((u) => ({
        user: u._id,
        percent: Number(percentMap[u._id]) || 0,
      }));
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        amountRupees: totalNum,
        category,
        paidBy,
        splitType,
        participants,
      };
      if (isEditing) {
        await onUpdateExpense(editingExpense._id, payload);
      } else {
        await onCreateExpense(payload);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Group Expense' : 'Log Group Expense'}
      subtitle="Automatically recalculates Minimum Cash Flow settlements across the trip."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="exp-title" className="block text-sm font-medium text-slate-200">
            Description
          </label>
          <input
            id="exp-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Sunset Cafe & Cold Brews"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="exp-amt" className="block text-xs font-medium text-slate-300">
              Amount (₹)
            </label>
            <input
              id="exp-amt"
              type="number"
              step="0.01"
              min="1"
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="2000"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="exp-cat" className="block text-xs font-medium text-slate-300">
              Category
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              <option value="food">Food</option>
              <option value="stay">Stay</option>
              <option value="transport">Transport</option>
              <option value="tickets">Tickets</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="exp-payer" className="block text-xs font-medium text-slate-300">
              Paid by
            </label>
            <select
              id="exp-payer"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              {memberUsers.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Split Mode Tabs */}
        <div>
          <span className="block text-xs font-medium text-slate-300 mb-1.5">Split mode</span>
          <div className="grid grid-cols-3 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
            {[
              { id: 'equal', label: 'Equal' },
              { id: 'exact', label: 'Exact (₹)' },
              { id: 'percent', label: 'Percent (%)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSplitType(tab.id)}
                className={`rounded-lg py-1.5 font-medium transition ${
                  splitType === tab.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Split Controls */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
          {splitType === 'equal' ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Split equally between ({selectedIds.length})</span>
                {totalNum > 0 && selectedIds.length > 0 ? (
                  <span className="font-medium text-emerald-300">
                    {formatINR(Math.round((totalNum * 100) / selectedIds.length))} / person
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {memberUsers.map((u) => {
                  const checked = selectedIds.includes(u._id);
                  return (
                    <label
                      key={u._id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                        checked
                          ? 'border-sky-500/50 bg-sky-500/10 text-slate-100'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleParticipant(u._id)}
                        className="rounded"
                      />
                      <span className="truncate">{u.name}</span>
                    </label>
                  );
                })}
              </div>
            </>
          ) : null}

          {splitType === 'exact' ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Enter exact ₹ share per member</span>
                <span
                  className={
                    Math.abs(exactSum - totalNum) < 0.01 ? 'text-emerald-300' : 'text-amber-300'
                  }
                >
                  ₹{exactSum.toFixed(2)} / ₹{totalNum.toFixed(2)}
                </span>
              </div>
              <div className="space-y-1.5">
                {memberUsers.map((u) => (
                  <div key={u._id} className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-200 truncate">{u.name}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={exactMap[u._id] ?? ''}
                      onChange={(e) =>
                        setExactMap((prev) => ({ ...prev, [u._id]: e.target.value }))
                      }
                      placeholder="0"
                      className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-right text-xs text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {splitType === 'percent' ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Enter percentage share</span>
                <span
                  className={
                    Math.abs(percentSum - 100) < 0.05 ? 'text-emerald-300' : 'text-amber-300'
                  }
                >
                  {percentSum.toFixed(1)}% / 100%
                </span>
              </div>
              <div className="space-y-1.5">
                {memberUsers.map((u) => (
                  <div key={u._id} className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-200 truncate">{u.name}</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={percentMap[u._id] ?? ''}
                      onChange={(e) =>
                        setPercentMap((prev) => ({ ...prev, [u._id]: e.target.value }))
                      }
                      className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-right text-xs text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {error ? (
          <div role="alert" className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-200">
            {error}
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Expense'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
