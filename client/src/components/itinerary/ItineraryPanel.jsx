import {
  ArrowDown,
  ArrowUp,
  Compass,
  MapPin,
  Pencil,
  Plus,
  Radar,
  Radio,
  Route,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR, getDayColor, STOP_CATEGORY_META } from '../../utils/format.js';

export function ItineraryPanel({
  trip,
  stops,
  metrics,
  selectedDay,
  onSelectDay,
  focusedStop,
  onSelectStop,
  onOpenAddStop,
  onEditStop,
  onReorderStop,
  onOptimizeDay,
  optimizing,
  showCentroid,
  onToggleCentroid,
  onToggleVote,
  onDeleteStop,
  onFindNearby,
  onPingLocation,
  nearbyResult,
  onClearNearby,
  currentUserId,
}) {
  const filteredStops =
    selectedDay === 'all' ? stops : stops.filter((s) => s.dayNumber === selectedDay);

  const activeDistanceKm =
    selectedDay === 'all'
      ? metrics.totalDistanceKm
      : metrics.dayDistancesKm?.[selectedDay] || 0;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
      {/* Header + Day Filter */}
      <div className="border-b border-slate-800 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Day-by-Day Itinerary</h2>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Route className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>
                {filteredStops.length} stops ·{' '}
                <strong className="text-slate-200">{activeDistanceKm} km</strong> route
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {metrics.centroid ? (
              <button
                type="button"
                onClick={onToggleCentroid}
                aria-pressed={showCentroid}
                title="Show geographic midpoint hub for picking a central stay"
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                  showCentroid
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-emerald-400/40'
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span className="hidden sm:inline">Stay Hub</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onOpenAddStop}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Stop</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSelectDay('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                selectedDay === 'all'
                  ? 'bg-slate-100 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              All Days
            </button>
            {Array.from({ length: trip.totalDays }, (_, i) => i + 1).map((day) => {
              const color = getDayColor(day);
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onSelectDay(day)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-slate-800 text-white ring-1 ring-sky-400'
                      : 'bg-slate-950/60 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                  <span>Day {day}</span>
                </button>
              );
            })}
          </div>

          {selectedDay !== 'all' && filteredStops.length >= 3 ? (
            <button
              type="button"
              disabled={optimizing}
              onClick={() => onOptimizeDay(selectedDay)}
              title="Reorder this day via Nearest-Neighbor shortest path"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{optimizing ? 'Sorting...' : 'Optimize Route'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Interactive MongoDB $nearSphere Geospatial Drawer */}
      {nearbyResult ? (
        <div className="border-b border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
              <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              MongoDB 2dsphere Nearby ({nearbyResult.stops.length} within {nearbyResult.radiusKm} km)
            </span>
            <button
              type="button"
              onClick={onClearNearby}
              aria-label="Close nearby results"
              className="rounded p-0.5 text-sky-300 hover:bg-sky-500/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="geo-radius-slider" className="text-[11px] text-slate-300 shrink-0">
              Radius:
            </label>
            <input
              id="geo-radius-slider"
              type="range"
              min={5}
              max={150}
              step={5}
              value={nearbyResult.radiusKm}
              onChange={(e) =>
                onFindNearby(
                  nearbyResult.center.lat,
                  nearbyResult.center.lng,
                  Number(e.target.value)
                )
              }
              className="w-full cursor-pointer"
            />
            <span className="font-mono text-[11px] text-sky-300 w-12 text-right shrink-0">
              {nearbyResult.radiusKm} km
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {nearbyResult.stops.map((match) => (
              <button
                key={match._id}
                type="button"
                onClick={() => onSelectStop(match)}
                className="rounded-lg border border-sky-500/30 bg-slate-950/80 px-2 py-1 text-[11px] text-slate-200 hover:border-sky-400"
              >
                {match.title} · <span className="text-sky-300">{match.distanceKm} km</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Ordered Stop List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filteredStops.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
            <MapPin className="mx-auto h-7 w-7 text-slate-600" aria-hidden="true" />
            <p className="mt-2">
              No stops on this day yet. Click anywhere on the map or hit <strong>Add Stop</strong>.
            </p>
          </div>
        ) : (
          filteredStops.map((stop) => {
            const color = getDayColor(stop.dayNumber);
            const catMeta = STOP_CATEGORY_META[stop.category] || STOP_CATEGORY_META.sightseeing;
            const hasVoted = (stop.votes || []).some(
              (v) => (v._id || v).toString() === currentUserId
            );
            const isSelected = focusedStop?._id === stop._id;
            const [lng, lat] = stop.location.coordinates;

            const dayGroup = stops.filter((s) => s.dayNumber === stop.dayNumber);
            const posInDay = dayGroup.findIndex((s) => s._id === stop._id);

            return (
              <div
                key={stop._id}
                className={`rounded-xl border p-3 transition ${
                  isSelected
                    ? 'border-sky-400 bg-slate-800/80'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectStop(stop)}
                    title="Focus on map"
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-slate-950 shadow"
                    style={{ backgroundColor: color }}
                  >
                    {posInDay + 1}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
                        style={{ backgroundColor: color }}
                      >
                        Day {stop.dayNumber}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${catMeta.badge}`}
                      >
                        {catMeta.label}
                      </span>
                      {stop.estimatedCostPaise > 0 ? (
                        <span className="text-[11px] font-medium text-emerald-300">
                          {formatINR(stop.estimatedCostPaise)}
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectStop(stop)}
                      className="mt-1 block text-left text-sm font-semibold text-white hover:text-sky-300"
                    >
                      {stop.title}
                    </button>

                    {stop.notes ? (
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{stop.notes}</p>
                    ) : null}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleVote(stop._id)}
                          aria-pressed={hasVoted}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
                            hasVoted
                              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                              : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                          <span>{stop.votes?.length || 0}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onFindNearby(lat, lng, nearbyResult?.radiusKm || 35)}
                          title="Run MongoDB 2dsphere $nearSphere search around this pin"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-300 hover:border-sky-500/50 hover:text-sky-300"
                        >
                          <Radar className="h-3 w-3 text-sky-400" aria-hidden="true" />
                          <span>Nearby</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onPingLocation(lat, lng, stop.title)}
                          title="Ping all live members' maps to look here"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"
                        >
                          <Radio className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                          <span>Ping</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditStop(stop)}
                          aria-label={`Edit ${stop.title}`}
                          className="rounded-lg border border-slate-800 bg-slate-900 p-1 text-slate-400 hover:border-sky-500/40 hover:text-sky-300"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={posInDay <= 0}
                          onClick={() => onReorderStop(stop._id, 'up')}
                          aria-label={`Move ${stop.title} earlier`}
                          className="rounded-lg border border-slate-800 bg-slate-900 p-1 text-slate-400 hover:text-white disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={posInDay === -1 || posInDay >= dayGroup.length - 1}
                          onClick={() => onReorderStop(stop._id, 'down')}
                          aria-label={`Move ${stop.title} later`}
                          className="rounded-lg border border-slate-800 bg-slate-900 p-1 text-slate-400 hover:text-white disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStop(stop._id)}
                          aria-label={`Delete ${stop.title}`}
                          className="rounded-lg border border-slate-800 bg-slate-900 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
