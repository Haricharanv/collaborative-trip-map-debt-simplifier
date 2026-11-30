const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(paise) {
  const rupees = (Number(paise) || 0) / 100;
  const isWhole = Math.abs(rupees - Math.round(rupees)) < 0.001;
  return `₹${inrFormatter.format(isWhole ? Math.round(rupees) : Number(rupees.toFixed(2)))}`;
}

export const DAY_COLORS = [
  '#38BDF8', // Day 1 - Sky
  '#34D399', // Day 2 - Emerald
  '#FB7185', // Day 3 - Rose
  '#FBBF24', // Day 4 - Amber
  '#A78BFA', // Day 5 - Violet
  '#2DD4BF', // Day 6 - Teal
];

export function getDayColor(dayNumber) {
  return DAY_COLORS[(Math.max(1, Number(dayNumber) || 1) - 1) % DAY_COLORS.length];
}

export const STOP_CATEGORY_META = {
  stay: { label: 'Stay', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  food: { label: 'Food', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  sightseeing: { label: 'Sightseeing', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  transit: { label: 'Transit', badge: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  activity: { label: 'Activity', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export const EXPENSE_CATEGORY_META = {
  stay: { label: 'Stay', color: '#A78BFA' },
  food: { label: 'Food', color: '#FBBF24' },
  transport: { label: 'Transport', color: '#38BDF8' },
  tickets: { label: 'Tickets', color: '#34D399' },
  settlement: { label: 'Settlement', color: '#2DD4BF' },
  other: { label: 'Other', color: '#FB7185' },
};
