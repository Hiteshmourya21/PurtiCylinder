"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";

// Leaflet's default marker icon paths resolve relative to the package on
// disk, which breaks under any bundler — this is the standard workaround.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Agents and destinations are deliberately different SHAPES (not just
// colors) so they're unmistakable at a glance even to a colorblind viewer:
// a rounded square with a truck glyph for an agent, a classic map pin
// (teardrop) for a destination. A selected agent/destination gets a larger,
// brighter version of its own icon rather than a color that could be
// confused with the "active delivery" red.
function agentIcon(selected: boolean): L.DivIcon {
  const size = selected ? 32 : 24;
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:8px;background:${selected ? "#1d4ed8" : "#2563eb"};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.58)}px;line-height:1;">🚚</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function pinIcon(color: string, selected: boolean): L.DivIcon {
  const size = selected ? 34 : 26;
  const height = Math.round(size * 1.3);
  return L.divIcon({
    className: "",
    html: `<svg width="${size}" height="${height}" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,0.4))">
      <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="${color}" stroke="white" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="4.5" fill="white"/>
    </svg>`,
    iconSize: [size, height],
    iconAnchor: [size / 2, height],
  });
}

const DESTINATION_COLOR: Record<"active-destination" | "pending-destination" | "selected-destination", string> = {
  "active-destination": "#dc2626",
  "pending-destination": "#9ca3af",
  "selected-destination": "#f59e0b",
};

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: "agent" | "active-destination" | "pending-destination" | "selected-destination";
  popup: string;
  selected?: boolean;
}

export interface MapRoute {
  id: string;
  positions: [number, number][];
  dashed?: boolean;
}

function iconFor(marker: MapMarker): L.DivIcon {
  if (marker.kind === "agent") return agentIcon(!!marker.selected);
  return pinIcon(DESTINATION_COLOR[marker.kind], !!marker.selected);
}

// MapContainer's center/zoom are read only on first mount — this recenters
// the already-created map instance when the caller flies to a newly
// selected agent, without remounting the whole map (which would lose the
// user's own pan/zoom on every re-render otherwise).
function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), 14), { duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.[0], target?.[1]]);
  return null;
}

export function AgentsMapInner({
  markers,
  routes = [],
  flyToTarget = null,
  onMarkerClick,
}: {
  markers: MapMarker[];
  routes?: MapRoute[];
  flyToTarget?: [number, number] | null;
  onMarkerClick?: (id: string) => void;
}) {
  const center: [number, number] =
    markers.length > 0 ? [markers[0].lat, markers[0].lng] : [20.5937, 78.9629]; // fallback: center of India

  return (
    <MapContainer center={center} zoom={markers.length > 0 ? 12 : 5} className="h-full w-full">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <FlyTo target={flyToTarget} />
      {routes.map((route) => (
        <Polyline
          key={route.id}
          positions={route.positions}
          pathOptions={{ color: "#2563eb", dashArray: route.dashed ? "6 6" : undefined, weight: route.dashed ? 3 : 4 }}
        />
      ))}
      {markers.map((marker) => (
        <Marker
          key={marker.id}
          position={[marker.lat, marker.lng]}
          icon={iconFor(marker)}
          title={marker.popup}
          eventHandlers={onMarkerClick ? { click: () => onMarkerClick(marker.id) } : undefined}
        >
          <Popup>{marker.popup}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
