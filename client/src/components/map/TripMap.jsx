import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { Crosshair, Maximize2, Radar, Radio, ThumbsUp, WifiOff } from 'lucide-react';
import { formatINR, getDayColor, STOP_CATEGORY_META } from '../../utils/format.js';

function createNumberedMarkerIcon(label, color, isActive) {
  const ring = isActive
    ? 'box-shadow:0 0 0 4px rgba(255,255,255,0.45),0 6px 14px rgba(0,0,0,0.5);'
    : 'box-shadow:0 4px 10px rgba(0,0,0,0.45);';
  return L.divIcon({
    className: 'map-pin-icon',
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:${color};color:#020617;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #0f172a;${ring}">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function createPingBeaconIcon(color = '#38BDF8') {
  return L.divIcon({
    className: 'map-ping-icon',
    html: `<div class="map-ping-ring" style="border-color:${color};"></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function createHubIcon() {
  return L.divIcon({
    className: 'map-hub-icon',
    html: `<div style="width:28px;height:28px;border-radius:8px;transform:rotate(45deg);background:#10b981;border:2px solid #ecfdf5;box-shadow:0 4px 12px rgba(16,185,129,0.55);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(-45deg);font-size:11px;font-weight:900;color:#022c22;">H</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function MapViewportController({ stops, focusedStop, activePing, fitTrigger }) {
  const map = useMap();

  useEffect(() => {
    if (activePing && Number.isFinite(activePing.lat) && Number.isFinite(activePing.lng)) {
      map.flyTo([activePing.lat, activePing.lng], Math.max(map.getZoom(), 11), { duration: 0.5 });
    }
  }, [activePing, map]);

  useEffect(() => {
    if (focusedStop?.location?.coordinates) {
      const [lng, lat] = focusedStop.location.coordinates;
      map.flyTo([lat, lng], Math.max(map.getZoom(), 11), { duration: 0.6 });
    }
  }, [focusedStop, map]);

  useEffect(() => {
    if ((focusedStop && fitTrigger === 0) || stops.length === 0) return;
    const latLngs = stops
      .filter((s) => s.location?.coordinates?.length === 2)
      .map((s) => [s.location.coordinates[1], s.location.coordinates[0]]);
    if (latLngs.length === 1) {
      map.setView(latLngs[0], 11);
    } else if (latLngs.length > 1) {
      map.fitBounds(latLngs, { padding: [45, 45], maxZoom: 12 });
    }
  }, [stops, focusedStop, fitTrigger, map]);

  return null;
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng);
    },
  });
  return null;
}

export function TripMap({
  stops,
  selectedDay,
  focusedStop,
  nearbyCenter,
  activePing,
  centroid,
  showCentroid,
  onMapClick,
  onSelectStop,
  onToggleVote,
  onFindNearby,
  onPingLocation,
}) {
  const [tileOffline, setTileOffline] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);

  const visibleStops = useMemo(
    () => (selectedDay === 'all' ? stops : stops.filter((s) => s.dayNumber === selectedDay)),
    [stops, selectedDay]
  );

  // Number stops sequentially per day (D1.1, D1.2 ... D2.1, D2.2)
  const numberedStops = useMemo(() => {
    const dayCounters = new Map();
    return visibleStops.map((stop) => {
      const nextNum = (dayCounters.get(stop.dayNumber) || 0) + 1;
      dayCounters.set(stop.dayNumber, nextNum);
      return { stop, dayIndex: nextNum };
    });
  }, [visibleStops]);

  const dayRoutes = useMemo(() => {
    const grouped = new Map();
    for (const stop of visibleStops) {
      if (!stop.location?.coordinates) continue;
      if (!grouped.has(stop.dayNumber)) grouped.set(stop.dayNumber, []);
      grouped.get(stop.dayNumber).push([stop.location.coordinates[1], stop.location.coordinates[0]]);
    }
    return [...grouped.entries()].filter(([, pts]) => pts.length >= 2);
  }, [visibleStops]);

  const defaultCenter = [12.4244, 75.7382];

  return (
    <div className="relative h-full min-h-[380px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <MapContainer center={defaultCenter} zoom={8} className="h-full w-full z-0" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setTileOffline(true),
            tileload: () => setTileOffline(false),
          }}
        />

        <MapViewportController
          stops={visibleStops}
          focusedStop={focusedStop}
          activePing={activePing}
          fitTrigger={fitTrigger}
        />
        <MapClickHandler onMapClick={onMapClick} />

        {dayRoutes.map(([day, positions]) => (
          <Polyline
            key={`route-day-${day}`}
            positions={positions}
            pathOptions={{
              color: getDayColor(day),
              weight: 4,
              opacity: 0.85,
              dashArray: '8 6',
            }}
          />
        ))}

        {nearbyCenter ? (
          <Circle
            center={[nearbyCenter.lat, nearbyCenter.lng]}
            radius={(nearbyCenter.radiusKm || 35) * 1000}
            pathOptions={{
              color: '#38BDF8',
              fillColor: '#38BDF8',
              fillOpacity: 0.12,
              weight: 2,
              dashArray: '6 4',
            }}
          />
        ) : null}

        {showCentroid && centroid ? (
          <Marker position={[centroid.lat, centroid.lng]} icon={createHubIcon()}>
            <Popup>
              <div className="min-w-44 space-y-2 text-xs">
                <span className="inline-block rounded-full bg-emerald-400 px-2 py-0.5 font-bold text-slate-950">
                  Central Stay Hub
                </span>
                <p className="font-semibold text-white">Geographic Midpoint</p>
                <p className="font-mono text-[11px] text-slate-400">
                  {centroid.lat.toFixed(4)}, {centroid.lng.toFixed(4)}
                </p>
                <button
                  type="button"
                  onClick={() => onFindNearby(centroid.lat, centroid.lng)}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-300 hover:bg-sky-500/30"
                >
                  <Radar className="h-3 w-3" aria-hidden="true" />
                  <span>Find Stops Near Hub</span>
                </button>
              </div>
            </Popup>
          </Marker>
        ) : null}

        {activePing ? (
          <Marker
            position={[activePing.lat, activePing.lng]}
            icon={createPingBeaconIcon(activePing.avatarColor)}
            interactive={false}
          />
        ) : null}

        {numberedStops.map(({ stop, dayIndex }) => {
          const [lng, lat] = stop.location.coordinates;
          const color = getDayColor(stop.dayNumber);
          const isFocused = focusedStop?._id === stop._id;
          const catMeta = STOP_CATEGORY_META[stop.category] || STOP_CATEGORY_META.sightseeing;

          return (
            <Marker
              key={stop._id}
              position={[lat, lng]}
              icon={createNumberedMarkerIcon(`D${stop.dayNumber}.${dayIndex}`, color, isFocused)}
              eventHandlers={{
                click: () => onSelectStop(stop),
              }}
            >
              <Popup>
                <div className="min-w-48 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 font-bold text-slate-950"
                      style={{ backgroundColor: color }}
                    >
                      Day {stop.dayNumber} · #{dayIndex}
                    </span>
                    <span className="text-slate-400">{catMeta.label}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{stop.title}</p>
                  {stop.notes ? <p className="text-slate-300">{stop.notes}</p> : null}
                  {stop.estimatedCostPaise > 0 ? (
                    <p className="text-emerald-300 font-medium">
                      Est. {formatINR(stop.estimatedCostPaise)}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleVote(stop._id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                    >
                      <ThumbsUp className="h-3 w-3 text-sky-400" aria-hidden="true" />
                      <span>{stop.votes?.length || 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFindNearby(lat, lng)}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-sky-300 hover:bg-sky-500/30"
                    >
                      <Radar className="h-3 w-3" aria-hidden="true" />
                      <span>Nearby</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPingLocation?.(lat, lng, stop.title)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Radio className="h-3 w-3" aria-hidden="true" />
                      <span>Ping</span>
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Fit All Stops Button */}
      {visibleStops.length > 0 ? (
        <button
          type="button"
          onClick={() => {
            onSelectStop(null);
            setFitTrigger((n) => n + 1);
          }}
          aria-label="Fit all visible stops on map"
          className="absolute bottom-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur transition hover:border-sky-400 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>Fit Route</span>
        </button>
      ) : null}

      {/* Live Ping Banner */}
      {activePing ? (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[400] inline-flex items-center gap-2 rounded-full border border-sky-400/60 bg-slate-950/95 px-3.5 py-1.5 text-xs font-medium text-white shadow-xl backdrop-blur">
          <Radio className="h-3.5 w-3.5 text-sky-400 animate-pulse" aria-hidden="true" />
          <span>
            <strong style={{ color: activePing.avatarColor }}>{activePing.name}</strong> pinged{' '}
            <em>{activePing.label}</em>
          </span>
        </div>
      ) : null}

      {/* Offline Map Tile Fallback Banner */}
      {tileOffline ? (
        <div className="pointer-events-none absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-950/95 px-3 py-1.5 text-[11px] font-medium text-amber-200 shadow-lg">
          <WifiOff className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          <span>Offline vector grid mode — pins &amp; routes active</span>
        </div>
      ) : null}

      {/* Floating Map Instruction Badge */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-200 shadow-lg backdrop-blur">
        <Crosshair className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        <span>Click anywhere on the map to pin a new stop</span>
      </div>
    </div>
  );
}
