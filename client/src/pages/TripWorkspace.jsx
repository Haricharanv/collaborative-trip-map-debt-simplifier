import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Map as MapIcon, Receipt, Settings2, Trash2, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { formatINR } from '../utils/format.js';
import { CopyButton } from '../components/common/CopyButton.jsx';
import { LiveToastStack } from '../components/common/LiveToastStack.jsx';
import { ModalDialog } from '../components/common/ModalDialog.jsx';
import { TripMap } from '../components/map/TripMap.jsx';
import { ItineraryPanel } from '../components/itinerary/ItineraryPanel.jsx';
import { AddStopModal } from '../components/itinerary/AddStopModal.jsx';
import { ExpensesPanel } from '../components/expenses/ExpensesPanel.jsx';
import { AddExpenseModal } from '../components/expenses/AddExpenseModal.jsx';

export function TripWorkspace({ tripId, onBack }) {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [trip, setTrip] = useState(null);
  const [stops, setStops] = useState([]);
  const [metrics, setMetrics] = useState({ dayDistancesKm: {}, totalDistanceKm: 0, centroid: null });
  const [expenses, setExpenses] = useState([]);
  const [settlementSummary, setSettlementSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);

  const [activeTab, setActiveTab] = useState('map'); // 'map' | 'expenses'
  const [selectedDay, setSelectedDay] = useState('all');
  const [focusedStop, setFocusedStop] = useState(null);
  const [nearbyResult, setNearbyResult] = useState(null);
  const [showCentroid, setShowCentroid] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [activePing, setActivePing] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [addStopOpen, setAddStopOpen] = useState(false);
  const [editingStop, setEditingStop] = useState(null);
  const [clickedCoords, setClickedCoords] = useState(null);

  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);

  const [tripSettingsOpen, setTripSettingsOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDest, setEditDest] = useState('');
  const [editDays, setEditDays] = useState(3);
  const [editBudget, setEditBudget] = useState(0);
  const [settingsError, setSettingsError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pingTimerRef = useRef(null);

  const pushToast = useCallback((activity) => {
    if (!activity || !activity.message) return;
    setToasts((prev) => [activity, ...prev].slice(0, 4));
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tripRes, stopsRes, expRes] = await Promise.all([
        api.get(`/trips/${tripId}`),
        api.get(`/trips/${tripId}/stops`),
        api.get(`/trips/${tripId}/expenses`),
      ]);
      setTrip(tripRes.trip);
      setStops(stopsRes.stops || []);
      setMetrics(
        stopsRes.metrics || { dayDistancesKm: {}, totalDistanceKm: 0, centroid: null }
      );
      setExpenses(expRes.expenses || []);
      setSettlementSummary(expRes.settlementSummary || null);
      setAnalytics(expRes.analytics || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadWorkspace();
    return () => clearTimeout(pingTimerRef.current);
  }, [loadWorkspace]);

  // Real-time Socket.io room subscription & live event handlers
  useEffect(() => {
    if (!socket || !tripId) return undefined;

    const joinRoom = () => socket.emit('trip:join', { tripId });
    joinRoom();

    const onPresence = (list) => setOnlineUsers(list || []);
    const onStopsSync = (payload) => {
      setStops(payload.stops || []);
      if (payload.metrics) setMetrics(payload.metrics);
      if (payload.activity && payload.activity.actorId !== user?._id) {
        pushToast(payload.activity);
      }
    };
    const onExpensesSync = (payload) => {
      setExpenses(payload.expenses || []);
      if (payload.settlementSummary) setSettlementSummary(payload.settlementSummary);
      if (payload.analytics) setAnalytics(payload.analytics);
      if (payload.activity && payload.activity.actorId !== user?._id) {
        pushToast(payload.activity);
      }
    };
    const onMemberJoined = (payload) => {
      if (payload?.members) {
        setTrip((prev) => (prev ? { ...prev, members: payload.members } : prev));
      }
      if (payload?.activity && payload.activity.actorId !== user?._id) {
        pushToast(payload.activity);
      }
    };
    const onTripUpdated = (payload) => {
      if (payload?.trip) setTrip(payload.trip);
      if (payload?.activity && payload.activity.actorId !== user?._id) {
        pushToast(payload.activity);
      }
    };
    const onTripDeleted = () => {
      onBack();
    };
    const onMapPinged = (ping) => {
      setActivePing(ping);
      clearTimeout(pingTimerRef.current);
      pingTimerRef.current = setTimeout(() => setActivePing(null), 4500);
      if (ping.userId !== user?._id) {
        pushToast({
          id: ping.id,
          actorName: ping.name,
          actorColor: ping.avatarColor,
          message: `pinged "${ping.label}" on the map`,
        });
      }
    };

    socket.on('connect', joinRoom);
    socket.on('presence:update', onPresence);
    socket.on('stops:sync', onStopsSync);
    socket.on('expenses:sync', onExpensesSync);
    socket.on('trip:memberJoined', onMemberJoined);
    socket.on('trip:updated', onTripUpdated);
    socket.on('trip:deleted', onTripDeleted);
    socket.on('map:pinged', onMapPinged);

    return () => {
      socket.emit('trip:leave', { tripId });
      socket.off('connect', joinRoom);
      socket.off('presence:update', onPresence);
      socket.off('stops:sync', onStopsSync);
      socket.off('expenses:sync', onExpensesSync);
      socket.off('trip:memberJoined', onMemberJoined);
      socket.off('trip:updated', onTripUpdated);
      socket.off('trip:deleted', onTripDeleted);
      socket.off('map:pinged', onMapPinged);
    };
  }, [socket, tripId, user?._id, pushToast, onBack]);

  const applyStopsPayload = (res) => {
    setStops(res.stops || []);
    if (res.metrics) setMetrics(res.metrics);
  };

  const applyExpensesPayload = (res) => {
    setExpenses(res.expenses || []);
    if (res.settlementSummary) setSettlementSummary(res.settlementSummary);
    if (res.analytics) setAnalytics(res.analytics);
  };

  const handleAddStop = async (stopBody) => {
    const res = await api.post(`/trips/${tripId}/stops`, stopBody);
    applyStopsPayload(res);
    if (res.stop) setFocusedStop(res.stop);
  };

  const handleUpdateStop = async (stopId, stopBody) => {
    const res = await api.patch(`/trips/${tripId}/stops/${stopId}`, stopBody);
    applyStopsPayload(res);
  };

  const handleReorderStop = async (stopId, direction) => {
    const res = await api.patch(`/trips/${tripId}/stops/${stopId}`, { direction });
    applyStopsPayload(res);
  };

  const handleOptimizeDay = async (dayNumber) => {
    setOptimizing(true);
    try {
      const res = await api.post(`/trips/${tripId}/stops/optimize`, { dayNumber });
      applyStopsPayload(res);
      if (res.optimization) {
        const { savedKm, afterKm } = res.optimization;
        pushToast({
          id: `opt-${Date.now()}`,
          actorName: 'Route Optimizer',
          actorColor: '#FBBF24',
          message:
            savedKm > 0
              ? `shortened Day ${dayNumber} by ${savedKm} km (now ${afterKm} km)`
              : `checked Day ${dayNumber} (${afterKm} km — already optimal)`,
        });
      }
    } finally {
      setOptimizing(false);
    }
  };

  const handleToggleVote = async (stopId) => {
    const res = await api.post(`/trips/${tripId}/stops/${stopId}/vote`, {});
    applyStopsPayload(res);
  };

  const handleDeleteStop = async (stopId) => {
    const res = await api.del(`/trips/${tripId}/stops/${stopId}`);
    if (focusedStop?._id === stopId) setFocusedStop(null);
    applyStopsPayload(res);
  };

  const handleFindNearby = async (lat, lng, radiusKm = 35) => {
    const res = await api.get(
      `/trips/${tripId}/stops/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&radiusKm=${encodeURIComponent(radiusKm)}`
    );
    setNearbyResult(res);
  };

  const handlePingLocation = (lat, lng, label) => {
    if (socket) {
      socket.emit('map:ping', { tripId, lat, lng, label });
    }
  };

  const handleCreateExpense = async (expenseBody) => {
    const res = await api.post(`/trips/${tripId}/expenses`, expenseBody);
    applyExpensesPayload(res);
  };

  const handleUpdateExpense = async (expenseId, expenseBody) => {
    const res = await api.patch(`/trips/${tripId}/expenses/${expenseId}`, expenseBody);
    applyExpensesPayload(res);
  };

  const handleSettleUp = async (settlementBody) => {
    const res = await api.post(`/trips/${tripId}/settle`, settlementBody);
    applyExpensesPayload(res);
  };

  const handleDeleteExpense = async (expenseId) => {
    const res = await api.del(`/trips/${tripId}/expenses/${expenseId}`);
    applyExpensesPayload(res);
  };

  const openTripSettings = () => {
    if (!trip) return;
    setEditTitle(trip.title);
    setEditDest(trip.destination);
    setEditDays(trip.totalDays);
    setEditBudget(Math.round((trip.budgetPaise || 0) / 100));
    setSettingsError('');
    setConfirmDeleteTrip(false);
    setTripSettingsOpen(true);
  };

  const handleSaveTripSettings = async (e) => {
    e.preventDefault();
    setSettingsError('');
    setSavingSettings(true);
    try {
      const res = await api.patch(`/trips/${tripId}`, {
        title: editTitle.trim(),
        destination: editDest.trim(),
        totalDays: Number(editDays),
        budgetRupees: Number(editBudget) || 0,
      });
      setTrip(res.trip);
      const expRes = await api.get(`/trips/${tripId}/expenses`);
      applyExpensesPayload(expRes);
      setTripSettingsOpen(false);
    } catch (err) {
      setSettingsError(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteTrip = async () => {
    setSettingsError('');
    setSavingSettings(true);
    try {
      await api.del(`/trips/${tripId}`);
      onBack();
    } catch (err) {
      setSettingsError(err.message);
      setSavingSettings(false);
    }
  };

  const handleExportMarkdown = () => {
    if (!trip) return;
    const lines = [
      `# ${trip.title}`,
      `**Destination:** ${trip.destination} | **Days:** ${trip.totalDays} | **Invite Code:** \`${trip.joinCode}\``,
      `**Total Route Distance:** ${metrics.totalDistanceKm} km | **Actual Spend:** ${formatINR(analytics?.totalSpentPaise || 0)}`,
      '',
      '## Day-by-Day Itinerary',
    ];

    for (let d = 1; d <= trip.totalDays; d += 1) {
      const dayStops = stops.filter((s) => s.dayNumber === d);
      lines.push(`\n### Day ${d} (${metrics.dayDistancesKm?.[d] || 0} km)`);
      if (dayStops.length === 0) {
        lines.push('- _No stops planned_');
      } else {
        dayStops.forEach((s, i) => {
          const cost = s.estimatedCostPaise > 0 ? ` — Est. ${formatINR(s.estimatedCostPaise)}` : '';
          lines.push(`${i + 1}. **${s.title}** [${s.category}]${cost}${s.notes ? ` — ${s.notes}` : ''}`);
        });
      }
    }

    lines.push('\n## Simplified Settlements');
    const payouts = settlementSummary?.simplifiedTransactions || [];
    if (payouts.length === 0) {
      lines.push('- All group balances are settled!');
    } else {
      payouts.forEach((tx) => {
        lines.push(`- ${tx.fromUser?.name} -> ${tx.toUser?.name}: **${formatINR(tx.amountPaise)}**`);
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), {
      href: url,
      download: `${trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-plan.md`,
    });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-6">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
          <p>{error || 'Trip not found'}</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isOwner = trip.createdBy?.toString() === user?._id;

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 space-y-4">
      {/* Workspace Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to trips dashboard"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-300 transition hover:border-sky-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-white">{trip.title}</h1>
              <CopyButton
                text={trip.joinCode}
                label={`Code: ${trip.joinCode}`}
                ariaLabel={`Copy trip invite code ${trip.joinCode}`}
              />
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {trip.destination} · {trip.totalDays} days · {trip.members.length} members
              {trip.budgetPaise > 0 ? ` · Budget ${formatINR(trip.budgetPaise)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Live Online Presence Pills */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{onlineUsers.length || 1} online</span>
            </span>
            <div className="flex items-center -space-x-1.5">
              {(onlineUsers.length > 0 ? onlineUsers : [user]).map((u) => (
                <span
                  key={u._id}
                  title={`${u.name} (Online)`}
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-950 text-[10px] font-bold text-slate-950"
                  style={{ backgroundColor: u.avatarColor || '#38BDF8' }}
                >
                  {u.name?.charAt(0).toUpperCase()}
                </span>
              ))}
            </div>
            <span className="hidden sm:inline text-[11px] text-slate-500">
              <Users className="inline h-3 w-3 mr-0.5" aria-hidden="true" />
              {trip.members.length} total
            </span>
          </div>

          <button
            type="button"
            onClick={handleExportMarkdown}
            title="Download Markdown itinerary & settlement plan"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:border-sky-400 hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span className="hidden md:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={openTripSettings}
            aria-label="Edit trip settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:border-sky-400 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* View Mode Switcher */}
          <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'map'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Itinerary &amp; Map</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expenses')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'expenses'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Expenses &amp; Split</span>
              {settlementSummary?.simplifiedCount > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === 'expenses'
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {settlementSummary.simplifiedCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Content */}
      {activeTab === 'map' ? (
        <div className="grid gap-4 lg:grid-cols-12 lg:h-[calc(100vh-11.5rem)]">
          <div className="lg:col-span-5 h-[480px] lg:h-full">
            <ItineraryPanel
              trip={trip}
              stops={stops}
              metrics={metrics}
              selectedDay={selectedDay}
              onSelectDay={(day) => {
                setSelectedDay(day);
                setFocusedStop(null);
              }}
              focusedStop={focusedStop}
              onSelectStop={setFocusedStop}
              onOpenAddStop={() => {
                setEditingStop(null);
                setClickedCoords(null);
                setAddStopOpen(true);
              }}
              onEditStop={(stop) => {
                setEditingStop(stop);
                setClickedCoords(null);
                setAddStopOpen(true);
              }}
              onReorderStop={handleReorderStop}
              onOptimizeDay={handleOptimizeDay}
              optimizing={optimizing}
              showCentroid={showCentroid}
              onToggleCentroid={() => setShowCentroid((prev) => !prev)}
              onToggleVote={handleToggleVote}
              onDeleteStop={handleDeleteStop}
              onFindNearby={handleFindNearby}
              onPingLocation={handlePingLocation}
              nearbyResult={nearbyResult}
              onClearNearby={() => setNearbyResult(null)}
              currentUserId={user?._id}
            />
          </div>

          <div className="lg:col-span-7 h-[440px] lg:h-full">
            <TripMap
              stops={stops}
              selectedDay={selectedDay}
              focusedStop={focusedStop}
              nearbyCenter={
                nearbyResult?.center
                  ? { ...nearbyResult.center, radiusKm: nearbyResult.radiusKm }
                  : null
              }
              activePing={activePing}
              centroid={metrics.centroid}
              showCentroid={showCentroid}
              onMapClick={(latlng) => {
                setEditingStop(null);
                setClickedCoords(latlng);
                setAddStopOpen(true);
              }}
              onSelectStop={setFocusedStop}
              onToggleVote={handleToggleVote}
              onFindNearby={(lat, lng) => handleFindNearby(lat, lng, nearbyResult?.radiusKm || 35)}
              onPingLocation={handlePingLocation}
            />
          </div>
        </div>
      ) : (
        <ExpensesPanel
          tripTitle={trip.title}
          expenses={expenses}
          settlementSummary={settlementSummary}
          analytics={analytics}
          onOpenAddExpense={() => {
            setEditingExpense(null);
            setAddExpenseOpen(true);
          }}
          onEditExpense={(exp) => {
            setEditingExpense(exp);
            setAddExpenseOpen(true);
          }}
          onSettleUp={handleSettleUp}
          onDeleteExpense={handleDeleteExpense}
        />
      )}

      {/* Modals */}
      <AddStopModal
        open={addStopOpen}
        onClose={() => {
          setAddStopOpen(false);
          setEditingStop(null);
        }}
        onAddStop={handleAddStop}
        onUpdateStop={handleUpdateStop}
        editingStop={editingStop}
        totalDays={trip.totalDays}
        initialCoords={clickedCoords}
        defaultDay={selectedDay === 'all' ? 1 : selectedDay}
      />

      <AddExpenseModal
        open={addExpenseOpen}
        onClose={() => {
          setAddExpenseOpen(false);
          setEditingExpense(null);
        }}
        members={trip.members}
        currentUserId={user?._id}
        editingExpense={editingExpense}
        onCreateExpense={handleCreateExpense}
        onUpdateExpense={handleUpdateExpense}
      />

      {/* Trip Settings & Budget Modal */}
      <ModalDialog
        open={tripSettingsOpen}
        onClose={() => setTripSettingsOpen(false)}
        title="Trip Settings & Budget"
        subtitle="Changes sync live for all members in this trip."
      >
        <form onSubmit={handleSaveTripSettings} className="space-y-4">
          <div>
            <label htmlFor="edit-trip-title" className="block text-sm font-medium text-slate-200">
              Trip title
            </label>
            <input
              id="edit-trip-title"
              type="text"
              required
              minLength={2}
              autoFocus
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="edit-trip-dest" className="block text-sm font-medium text-slate-200">
              Destination
            </label>
            <input
              id="edit-trip-dest"
              type="text"
              required
              minLength={2}
              value={editDest}
              onChange={(e) => setEditDest(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-trip-days" className="block text-xs font-medium text-slate-300">
                Total days
              </label>
              <input
                id="edit-trip-days"
                type="number"
                min={1}
                max={30}
                required
                value={editDays}
                onChange={(e) => setEditDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="edit-trip-budget" className="block text-xs font-medium text-slate-300">
                Target budget (₹)
              </label>
              <input
                id="edit-trip-budget"
                type="number"
                min={0}
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {settingsError ? (
            <div role="alert" className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-200">
              {settingsError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            {isOwner ? (
              confirmDeleteTrip ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleDeleteTrip}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTrip(false)}
                    className="rounded-xl border border-slate-700 px-2.5 py-2 text-xs text-slate-300"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTrip(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Trip</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTripSettingsOpen(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Live Socket.io Activity Toast Stack */}
      <LiveToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        modalOpen={addStopOpen || addExpenseOpen || tripSettingsOpen}
      />
    </div>
  );
}
