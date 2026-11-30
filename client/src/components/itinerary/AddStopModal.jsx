import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { ModalDialog } from '../common/ModalDialog.jsx';
import { PRESET_PLACES } from '../../data/presetPlaces.js';

export function AddStopModal({
  open,
  onClose,
  onAddStop,
  onUpdateStop,
  editingStop,
  totalDays,
  initialCoords,
  defaultDay,
}) {
  const isEditing = Boolean(editingStop);

  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [dayNumber, setDayNumber] = useState(defaultDay || 1);
  const [category, setCategory] = useState('sightseeing');
  const [estimatedCostRupees, setEstimatedCostRupees] = useState('');
  const [notes, setNotes] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSearch('');

    if (editingStop) {
      setTitle(editingStop.title || '');
      setDayNumber(editingStop.dayNumber || 1);
      setCategory(editingStop.category || 'sightseeing');
      setEstimatedCostRupees(
        editingStop.estimatedCostPaise > 0 ? String(editingStop.estimatedCostPaise / 100) : ''
      );
      setNotes(editingStop.notes || '');
      const [stopLng, stopLat] = editingStop.location?.coordinates || [75.7382, 12.4244];
      setLat(Number(stopLat).toFixed(5));
      setLng(Number(stopLng).toFixed(5));
      return;
    }

    setTitle('');
    setNotes('');
    setEstimatedCostRupees('');
    setCategory('sightseeing');
    setDayNumber(defaultDay || 1);
    if (initialCoords) {
      setLat(Number(initialCoords.lat).toFixed(5));
      setLng(Number(initialCoords.lng).toFixed(5));
    } else {
      setLat('12.42440');
      setLng('75.73820');
    }
  }, [open, editingStop, initialCoords, defaultDay]);

  const filteredPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PRESET_PLACES.slice(0, 6);
    return PRESET_PLACES.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 6);
  }, [search]);

  const applyPreset = (place) => {
    setTitle(place.title);
    setCategory(place.category);
    setLat(place.lat.toFixed(5));
    setLng(place.lng.toFixed(5));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        dayNumber: Number(dayNumber),
        category,
        estimatedCostRupees: Number(estimatedCostRupees) || 0,
        notes: notes.trim(),
      };

      if (isEditing) {
        await onUpdateStop(editingStop._id, payload);
      } else {
        await onAddStop({
          ...payload,
          lat: Number(lat),
          lng: Number(lng),
        });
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
      title={isEditing ? 'Edit Stop' : 'Pin a Stop to the Map'}
      subtitle={
        isEditing
          ? 'Move this stop to another day or adjust notes & cost estimates.'
          : initialCoords
            ? `Pinned from map click (${Number(initialCoords.lat).toFixed(4)}, ${Number(initialCoords.lng).toFixed(4)})`
            : 'Pick a quick preset place or enter custom coordinates.'
      }
    >
      <div className="space-y-4">
        {!isEditing ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Search className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Quick Place Picker (Offline-ready presets)</span>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Mysuru, Coorg, Hampi, Goa..."
              aria-label="Filter preset places"
              className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {filteredPresets.map((place) => (
                <button
                  key={place.title}
                  type="button"
                  onClick={() => applyPreset(place)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-200"
                >
                  <MapPin className="h-3 w-3 text-sky-400" aria-hidden="true" />
                  <span className="max-w-44 truncate">{place.title}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="stop-title" className="block text-sm font-medium text-slate-200">
              Stop name
            </label>
            <input
              id="stop-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mandalpatti Sunset Viewpoint"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="stop-day" className="block text-xs font-medium text-slate-300">
                Day
              </label>
              <select
                id="stop-day"
                value={dayNumber}
                onChange={(e) => setDayNumber(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="stop-cat" className="block text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                id="stop-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                <option value="sightseeing">Sightseeing</option>
                <option value="food">Food</option>
                <option value="stay">Stay</option>
                <option value="activity">Activity</option>
                <option value="transit">Transit</option>
              </select>
            </div>

            <div>
              <label htmlFor="stop-cost" className="block text-xs font-medium text-slate-300">
                Est. Cost (₹)
              </label>
              <input
                id="stop-cost"
                type="number"
                min={0}
                value={estimatedCostRupees}
                onChange={(e) => setEstimatedCostRupees(e.target.value)}
                placeholder="500"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {!isEditing ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="stop-lat" className="block text-xs font-medium text-slate-300">
                  Latitude
                </label>
                <input
                  id="stop-lat"
                  type="number"
                  step="any"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="stop-lng" className="block text-xs font-medium text-slate-300">
                  Longitude
                </label>
                <input
                  id="stop-lng"
                  type="number"
                  step="any"
                  required
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label htmlFor="stop-notes" className="block text-xs font-medium text-slate-300">
              Notes
            </label>
            <textarea
              id="stop-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Best visited early morning; carry cash for jeep."
              className="mt-1 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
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
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Pin Stop'}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
