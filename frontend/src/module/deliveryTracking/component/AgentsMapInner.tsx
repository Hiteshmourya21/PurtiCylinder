"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";

// Leaflet's default marker icon paths resolve relative to the package on
// disk, which breaks under any bundler — this is the standard workaround.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Small colored-dot icons (no extra image assets) to tell agents apart from
// order destinations at a glance, and an active destination from a pending
// one.
function dotIcon(color: string, size = 16) {
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 0 2px rgba(0,0,0,0.5)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const AGENT_ICON = dotIcon("#2563eb", 20);
const ACTIVE_DESTINATION_ICON = dotIcon("#dc2626");
const PENDING_DESTINATION_ICON = dotIcon("#9ca3af");

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: "agent" | "active-destination" | "pending-destination";
  popup: string;
}

export interface MapRoute {
  id: string;
  positions: [number, number][];
}

const ICONS: Record<MapMarker["kind"], L.DivIcon> = {
  agent: AGENT_ICON,
  "active-destination": ACTIVE_DESTINATION_ICON,
  "pending-destination": PENDING_DESTINATION_ICON,
};

export function AgentsMapInner({ markers, routes = [] }: { markers: MapMarker[]; routes?: MapRoute[] }) {
  const center: [number, number] =
    markers.length > 0 ? [markers[0].lat, markers[0].lng] : [20.5937, 78.9629]; // fallback: center of India

  return (
    <MapContainer center={center} zoom={markers.length > 0 ? 12 : 5} className="h-full w-full">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      {routes.map((route) => (
        <Polyline key={route.id} positions={route.positions} pathOptions={{ color: "#2563eb", dashArray: "6 6" }} />
      ))}
      {markers.map((marker) => (
        <Marker key={marker.id} position={[marker.lat, marker.lng]} icon={ICONS[marker.kind]}>
          <Popup>{marker.popup}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
