const toId = (val) => (val && val._id ? val._id.toString() : String(val));

function assertNoDuplicateUsers(entries) {
  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.user)) {
      throw new Error('Duplicate participant in split list');
    }
    seen.add(entry.user);
  }
}

/**
 * Distributes an integer paise total across participants according to splitType.
 * Guarantees sum(result.amountPaise) === amountPaise with zero rounding drift.
 *
 * @param {number} amountPaise - Positive integer total in paise.
 * @param {'equal'|'exact'|'percent'} splitType
 * @param {Array<string|{user?:string,userId?:string,amountPaise?:number,percent?:number}>} participants
 * @returns {Array<{user: string, amountPaise: number}>}
 */
export function computeSplitsPaise(amountPaise, splitType, participants) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('amountPaise must be a positive integer');
  }
  if (!Array.isArray(participants) || participants.length === 0) {
    throw new Error('At least one participant is required');
  }

  if (splitType === 'equal') {
    const uniqueIds = [
      ...new Set(participants.map((p) => toId(typeof p === 'string' ? p : p.user || p.userId))),
    ];
    if (uniqueIds.length === 0) {
      throw new Error('At least one valid participant is required');
    }
    const base = Math.floor(amountPaise / uniqueIds.length);
    let remainder = amountPaise % uniqueIds.length;
    return uniqueIds.map((user) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return { user, amountPaise: base + extra };
    });
  }

  if (splitType === 'exact') {
    const normalized = participants.map((p) => {
      const user = toId(p.user || p.userId);
      const val = Number(p.amountPaise);
      if (!Number.isInteger(val) || val < 0) {
        throw new Error('Exact split amounts must be non-negative integers in paise');
      }
      return { user, amountPaise: val };
    });
    assertNoDuplicateUsers(normalized);
    const total = normalized.reduce((acc, item) => acc + item.amountPaise, 0);
    if (total !== amountPaise) {
      throw new Error(`Exact split sum (${total}) must equal expense total (${amountPaise})`);
    }
    return normalized.filter((item) => item.amountPaise > 0);
  }

  if (splitType === 'percent') {
    const entries = participants.map((p) => {
      const user = toId(p.user || p.userId);
      const percent = Number(p.percent);
      if (!Number.isFinite(percent) || percent < 0) {
        throw new Error('Percentages must be non-negative numbers');
      }
      return { user, percent };
    });
    assertNoDuplicateUsers(entries);
    const percentSum = entries.reduce((acc, item) => acc + item.percent, 0);
    if (Math.abs(percentSum - 100) > 0.01) {
      throw new Error(`Percent split sum (${percentSum.toFixed(2)}%) must equal 100%`);
    }

    const allocated = entries.map((entry, index) => {
      const exact = (amountPaise * entry.percent) / 100;
      const floored = Math.floor(exact);
      return {
        index,
        user: entry.user,
        amountPaise: floored,
        remainder: exact - floored,
      };
    });

    let missing = amountPaise - allocated.reduce((acc, x) => acc + x.amountPaise, 0);
    const byRemainder = [...allocated].sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < byRemainder.length && missing > 0; i += 1) {
      allocated[byRemainder[i].index].amountPaise += 1;
      missing -= 1;
    }

    return allocated
      .filter((item) => item.amountPaise > 0)
      .map(({ user, amountPaise: share }) => ({ user, amountPaise: share }));
  }

  throw new Error(`Unsupported splitType: ${splitType}`);
}

/**
 * Computes raw pairwise debts ("Before") and Minimum Cash Flow settlements ("After").
 */
export function simplifyTripDebts(memberIds, expenses = []) {
  const netByUser = new Map();
  const paidByUser = new Map();
  const shareByUser = new Map();
  const pairwise = new Map();

  const ensureUser = (uid) => {
    if (!netByUser.has(uid)) {
      netByUser.set(uid, 0);
      paidByUser.set(uid, 0);
      shareByUser.set(uid, 0);
    }
  };

  for (const id of memberIds) {
    ensureUser(toId(id));
  }

  const addPairwise = (from, to, amt) => {
    if (from === to || amt <= 0) return;
    const key = `${from}->${to}`;
    pairwise.set(key, (pairwise.get(key) || 0) + amt);
  };

  for (const expense of expenses) {
    const payerId = toId(expense.paidBy);
    const amountPaise = Number(expense.amountPaise) || 0;
    ensureUser(payerId);

    netByUser.set(payerId, netByUser.get(payerId) + amountPaise);
    if (!expense.isSettlement) {
      paidByUser.set(payerId, paidByUser.get(payerId) + amountPaise);
    }

    for (const split of expense.splits || []) {
      const splitUserId = toId(split.user);
      const share = Number(split.amountPaise) || 0;
      ensureUser(splitUserId);

      netByUser.set(splitUserId, netByUser.get(splitUserId) - share);
      if (!expense.isSettlement) {
        shareByUser.set(splitUserId, shareByUser.get(splitUserId) + share);
        addPairwise(splitUserId, payerId, share);
      } else {
        addPairwise(splitUserId, payerId, share);
      }
    }
  }

  const creditors = [];
  const debtors = [];
  const memberBalances = [];

  for (const [userId, netPaise] of netByUser.entries()) {
    memberBalances.push({
      userId,
      paidPaise: paidByUser.get(userId) || 0,
      sharePaise: shareByUser.get(userId) || 0,
      netPaise,
    });
    if (netPaise > 0) {
      creditors.push({ userId, amountPaise: netPaise });
    } else if (netPaise < 0) {
      debtors.push({ userId, amountPaise: -netPaise });
    }
  }

  creditors.sort((a, b) => b.amountPaise - a.amountPaise || a.userId.localeCompare(b.userId));
  debtors.sort((a, b) => b.amountPaise - a.amountPaise || a.userId.localeCompare(b.userId));

  const simplifiedTransactions = [];
  let dIdx = 0;
  let cIdx = 0;
  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];
    const transfer = Math.min(debtor.amountPaise, creditor.amountPaise);

    if (transfer > 0) {
      simplifiedTransactions.push({
        from: debtor.userId,
        to: creditor.userId,
        amountPaise: transfer,
      });
    }

    debtor.amountPaise -= transfer;
    creditor.amountPaise -= transfer;
    if (debtor.amountPaise === 0) dIdx += 1;
    if (creditor.amountPaise === 0) cIdx += 1;
  }

  let rawTransactions = [];
  if (simplifiedTransactions.length > 0) {
    const allUsers = [...netByUser.keys()].sort();
    for (let i = 0; i < allUsers.length; i += 1) {
      for (let j = i + 1; j < allUsers.length; j += 1) {
        const u = allUsers[i];
        const v = allUsers[j];
        const netUV = (pairwise.get(`${u}->${v}`) || 0) - (pairwise.get(`${v}->${u}`) || 0);
        if (netUV > 0) {
          rawTransactions.push({ from: u, to: v, amountPaise: netUV });
        } else if (netUV < 0) {
          rawTransactions.push({ from: v, to: u, amountPaise: -netUV });
        }
      }
    }
  }

  const rawTransferCount = rawTransactions.length;
  const simplifiedCount = simplifiedTransactions.length;
  const savedTransfers = Math.max(0, rawTransferCount - simplifiedCount);
  const savingsPercent =
    rawTransferCount > 0 ? Math.round((savedTransfers / rawTransferCount) * 100) : 0;

  return {
    memberBalances,
    rawTransactions,
    simplifiedTransactions,
    rawTransferCount,
    simplifiedCount,
    savedTransfers,
    savingsPercent,
  };
}
