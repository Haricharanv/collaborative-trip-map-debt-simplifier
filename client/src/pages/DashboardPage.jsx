import { useCallback, useEffect, useState } from 'react';
import { Calendar, KeyRound, MapPin, Plus, Receipt, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { formatINR } from '../utils/format.js';
import { ModalDialog } from '../components/common/ModalDialog.jsx';
import { CopyButton } from '../components/common/CopyButton.jsx';

export function DashboardPage({ onSelectTrip }) {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [error, setError] = useState('');

  // Create form state
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [totalDays, setTotalDays] = useState(3);
  const [budgetRupees, setBudgetRupees] = useState(15000);
  const [submitting, setSubmitting] = useState(false);

  // Join form state
  const [joinCode, setJoinCode] = useState('');

  const loadTrips = useCallback(async () => {
    try {
      const res = await api.get('/trips');
      setTrips(res.trips || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/trips', {
        title,
        destination,
        totalDays: Number(totalDays),
        budgetRupees: Number(budgetRupees) || 0,
      });
      setCreateOpen(false);
      setTitle('');
      setDestination('');
      onSelectTrip(res.trip._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/trips/join', { joinCode: joinCode.trim().toUpperCase() });
      setJoinOpen(false);
      setJoinCode('');
      onSelectTrip(res.trip._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Your Trips</h1>
          <p className="mt-1 text-sm text-slate-400">
            Open an existing itinerary or join a friend&apos;s board using a 6-character invite code.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setError('');
              setJoinOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800"
          >
            <KeyRound className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <span>Join with Code</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setError('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Trip</span>
          </button>
        </div>
      </div>

      {error && !createOpen && !joinOpen ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <MapPin className="mx-auto h-10 w-10 text-sky-400/70" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-100">No trips yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Create a new trip or join the seeded demo trip using code{' '}
            <span className="font-mono font-semibold text-sky-300">COORG6</span>.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trips.map((trip) => (
            <div
              key={trip._id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 transition hover:border-sky-500/50 hover:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-400">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {trip.destination}
                    </span>
                    <h2 className="mt-1 text-lg font-semibold text-white">{trip.title}</h2>
                  </div>
                  <CopyButton
                    text={trip.joinCode}
                    label={trip.joinCode}
                    ariaLabel={`Copy invite code ${trip.joinCode}`}
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {trip.totalDays} days
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {trip.stopCount ?? 0} stops
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Receipt className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {trip.expenseCount ?? 0} expenses
                  </span>
                </div>

                {trip.budgetPaise > 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Budget: <span className="font-medium text-slate-200">{formatINR(trip.budgetPaise)}</span>
                  </p>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-4">
                <div className="flex items-center -space-x-2">
                  {trip.members.slice(0, 5).map((m) => (
                    <span
                      key={m.user?._id}
                      title={m.user?.name}
                      className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 text-[11px] font-bold text-slate-950"
                      style={{ backgroundColor: m.user?.avatarColor || '#38BDF8' }}
                    >
                      {m.user?.name?.charAt(0).toUpperCase() || '?'}
                    </span>
                  ))}
                  {trip.members.length > 5 ? (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 bg-slate-800 text-[10px] font-semibold text-slate-300">
                      +{trip.members.length - 5}
                    </span>
                  ) : null}
                  <span className="pl-4 text-xs text-slate-400 inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {trip.members.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTrip(trip._id)}
                  className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-sky-300 transition group-hover:bg-sky-500 group-hover:text-slate-950"
                >
                  Open Board
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Trip Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a New Trip"
        subtitle="You'll get a 6-character invite code so friends can collaborate live."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="trip-title" className="block text-sm font-medium text-slate-200">
              Trip title
            </label>
            <input
              id="trip-title"
              type="text"
              required
              autoFocus
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Gokarna Beach Hopping"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="trip-dest" className="block text-sm font-medium text-slate-200">
              Destination
            </label>
            <input
              id="trip-dest"
              type="text"
              required
              minLength={2}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Gokarna, Karnataka"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="trip-days" className="block text-sm font-medium text-slate-200">
                Total days
              </label>
              <input
                id="trip-days"
                type="number"
                min={1}
                max={30}
                required
                value={totalDays}
                onChange={(e) => setTotalDays(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="trip-budget" className="block text-sm font-medium text-slate-200">
                Target budget (₹)
              </label>
              <input
                id="trip-budget"
                type="number"
                min={0}
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {error ? (
            <div role="alert" className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Trip'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Join Trip Modal */}
      <ModalDialog
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join a Trip via Invite Code"
        subtitle='Try "COORG6" to join the pre-seeded weekend road trip.'
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label htmlFor="join-code" className="block text-sm font-medium text-slate-200">
              Invite code
            </label>
            <input
              id="join-code"
              type="text"
              required
              autoFocus
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="COORG6"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-base uppercase tracking-widest text-sky-300 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {error ? (
            <div role="alert" className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setJoinOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
            >
              {submitting ? 'Joining...' : 'Join Trip'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </main>
  );
}
