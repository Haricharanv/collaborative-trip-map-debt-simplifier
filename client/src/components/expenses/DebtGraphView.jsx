import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowRight, CheckCircle2, GitCompareArrows, QrCode, Sparkles } from 'lucide-react';
import { formatINR } from '../../utils/format.js';
import { CopyButton } from '../common/CopyButton.jsx';
import { ModalDialog } from '../common/ModalDialog.jsx';

/**
 * Interactive SVG + Action Card visualization of Minimum Cash Flow debt simplification,
 * with WhatsApp summary export and UPI QR payment preview.
 */
export function DebtGraphView({ tripTitle, summary, totalSpentPaise = 0, onSettleUp }) {
  const [showRaw, setShowRaw] = useState(false);
  const [settlingKey, setSettlingKey] = useState(null);
  const [qrTx, setQrTx] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const {
    memberBalances = [],
    rawTransactions = [],
    simplifiedTransactions = [],
    rawTransferCount = 0,
    simplifiedCount = 0,
    savingsPercent = 0,
  } = summary || {};

  const activeTransactions = showRaw ? rawTransactions : simplifiedTransactions;

  const whatsappSummary = useMemo(() => {
    const header = `*${tripTitle || 'Collaborative Trip'} — Settlement Summary*\nTotal Trip Spend: ${formatINR(totalSpentPaise)}`;
    if (simplifiedTransactions.length === 0) {
      return `${header}\nAll group balances are settled!`;
    }
    const lines = simplifiedTransactions.map(
      (tx) =>
        `• ${tx.fromUser?.name || 'Member'} -> ${tx.toUser?.name || 'Member'}: ${formatINR(tx.amountPaise)}`
    );
    return `${header}\nSimplified (${rawTransferCount} -> ${simplifiedCount} transfers):\n${lines.join('\n')}`;
  }, [tripTitle, totalSpentPaise, simplifiedTransactions, rawTransferCount, simplifiedCount]);

  useEffect(() => {
    if (!qrTx) {
      setQrDataUrl('');
      return;
    }
    const amountRupees = (qrTx.amountPaise / 100).toFixed(2);
    const payeeSlug = (qrTx.toUser?.name || 'friend').toLowerCase().replace(/[^a-z0-9]/g, '');
    const upiUri = `upi://pay?pa=${payeeSlug}@upi&pn=${encodeURIComponent(qrTx.toUser?.name || 'Member')}&am=${amountRupees}&cu=INR&tn=${encodeURIComponent(tripTitle || 'Trip Settlement')}`;

    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#f8fafc' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [qrTx, tripTitle]);

  const nodeLayout = useMemo(() => {
    const cx = 210;
    const cy = 125;
    const rx = 148;
    const ry = 88;
    const n = memberBalances.length || 1;
    const map = new Map();

    memberBalances.forEach((b, i) => {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      map.set(b.userId, {
        ...b,
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      });
    });
    return map;
  }, [memberBalances]);

  const handleSettle = async (tx) => {
    const key = `${tx.from}-${tx.to}`;
    setSettlingKey(key);
    try {
      await onSettleUp({
        fromUserId: tx.from,
        toUserId: tx.to,
        amountRupees: tx.amountPaise / 100,
      });
      setQrTx(null);
    } finally {
      setSettlingKey(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-5">
      {/* Before vs After Highlight Banner */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Minimum Cash Flow Simplification Engine</span>
          </div>
          <h3 className="mt-1 text-lg font-bold text-white">
            {simplifiedCount === 0
              ? 'All group debts are settled!'
              : `${rawTransferCount} raw IOUs simplified into ${simplifiedCount} payout${simplifiedCount === 1 ? '' : 's'}`}
          </h3>
          {savingsPercent > 0 ? (
            <p className="text-xs text-slate-400">
              Eliminated <span className="font-semibold text-emerald-300">{savingsPercent}%</span>{' '}
              of redundant transfers while keeping net balances identical.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={whatsappSummary}
            label="Copy WhatsApp Summary"
            ariaLabel="Copy WhatsApp settlement summary"
          />
          {rawTransferCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                showRaw
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-500/40'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {showRaw
                  ? `Showing Raw Before (${rawTransferCount})`
                  : `Compare Raw Before (${rawTransferCount})`}
              </span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Visual SVG Graph + Action Cards */}
      {simplifiedCount === 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-emerald-200">Zero pending balances</p>
          <p className="mt-1 text-xs text-emerald-300/80">
            Every trip member is squared up. Add a new expense to recalculate.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2 items-center">
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-2">
            <svg viewBox="0 0 420 250" className="w-full h-56 select-none" aria-label="Debt flow graph">
              <defs>
                <marker
                  id="arrow-simplified"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
                </marker>
                <marker
                  id="arrow-raw"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#FBBF24" />
                </marker>
              </defs>

              {activeTransactions.map((tx, idx) => {
                const fromNode = nodeLayout.get(tx.from);
                const toNode = nodeLayout.get(tx.to);
                if (!fromNode || !toNode) return null;

                const dx = toNode.x - fromNode.x;
                const dy = toNode.y - fromNode.y;
                const len = Math.hypot(dx, dy) || 1;
                const pad = 26;
                const x1 = fromNode.x + (dx / len) * pad;
                const y1 = fromNode.y + (dy / len) * pad;
                const x2 = toNode.x - (dx / len) * (pad + 4);
                const y2 = toNode.y - (dy / len) * (pad + 4);
                const mx = (x1 + x2) / 2 + (idx % 2 === 0 ? 10 : -10);
                const my = (y1 + y2) / 2 - 8;

                return (
                  <g key={`${tx.from}-${tx.to}-${idx}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={showRaw ? '#FBBF24' : '#34D399'}
                      strokeWidth={showRaw ? '1.8' : '2.5'}
                      strokeDasharray={showRaw ? '4 4' : undefined}
                      markerEnd={showRaw ? 'url(#arrow-raw)' : 'url(#arrow-simplified)'}
                      opacity={0.9}
                    />
                    <rect
                      x={mx - 26}
                      y={my - 9}
                      width="52"
                      height="17"
                      rx="6"
                      fill="#0f172a"
                      stroke={showRaw ? '#FBBF24' : '#34D399'}
                      strokeWidth="0.8"
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {formatINR(tx.amountPaise)}
                    </text>
                  </g>
                );
              })}

              {[...nodeLayout.values()].map((node) => {
                const netColor =
                  node.netPaise > 0 ? '#34D399' : node.netPaise < 0 ? '#FB7185' : '#94A3B8';
                return (
                  <g key={node.userId}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="21"
                      fill="#0f172a"
                      stroke={node.user?.avatarColor || '#38BDF8'}
                      strokeWidth="3"
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {node.user?.name?.charAt(0).toUpperCase() || '?'}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 33}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {node.user?.name?.split(' ')[0]}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 44}
                      textAnchor="middle"
                      fill={netColor}
                      fontSize="9"
                      fontWeight="700"
                    >
                      {node.netPaise >= 0 ? `+${formatINR(node.netPaise)}` : formatINR(node.netPaise)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {showRaw ? 'Unsimplified Pairwise IOUs (Before)' : 'Optimal Settlement Payouts (After)'}
            </p>
            {activeTransactions.map((tx, idx) => {
              const key = `${tx.from}-${tx.to}`;
              return (
                <div
                  key={`${key}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950"
                      style={{ backgroundColor: tx.fromUser?.avatarColor || '#FB7185' }}
                    >
                      {tx.fromUser?.name?.charAt(0)}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {tx.fromUser?.name?.split(' ')[0]}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950"
                      style={{ backgroundColor: tx.toUser?.avatarColor || '#34D399' }}
                    >
                      {tx.toUser?.name?.charAt(0)}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {tx.toUser?.name?.split(' ')[0]}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-sm font-bold text-emerald-300 mr-1">
                      {formatINR(tx.amountPaise)}
                    </span>
                    {!showRaw ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setQrTx(tx)}
                          aria-label={`Show UPI QR for ${tx.fromUser?.name} paying ${tx.toUser?.name}`}
                          className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={settlingKey === key}
                          onClick={() => handleSettle(tx)}
                          className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-50"
                        >
                          {settlingKey === key ? '...' : 'Settle Up'}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* UPI Settlement QR Modal */}
      <ModalDialog
        open={Boolean(qrTx)}
        onClose={() => setQrTx(null)}
        title="UPI Settlement QR"
        subtitle={
          qrTx
            ? `${qrTx.fromUser?.name} pays ${qrTx.toUser?.name} ${formatINR(qrTx.amountPaise)}`
            : ''
        }
      >
        {qrTx ? (
          <div className="flex flex-col items-center gap-4 text-center">
            {qrDataUrl ? (
              <div className="rounded-2xl bg-slate-50 p-3 shadow-lg">
                <img
                  src={qrDataUrl}
                  alt={`UPI QR code for ${formatINR(qrTx.amountPaise)}`}
                  width={220}
                  height={220}
                  className="rounded-lg"
                />
              </div>
            ) : null}
            <p className="text-xs text-slate-400">
              Scan with any UPI app to pay{' '}
              <strong className="text-white">{formatINR(qrTx.amountPaise)}</strong>, then record the
              settlement below.
            </p>
            <div className="flex w-full justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setQrTx(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
              <button
                type="button"
                disabled={settlingKey === `${qrTx.from}-${qrTx.to}`}
                onClick={() => handleSettle(qrTx)}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Mark as Settled
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
