"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import type { GeoPoint } from "@/types";

// Leaflet's default marker icon paths resolve relative to the package on
// disk, which breaks under any bundler — same workaround as AgentsMapInner.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629]; // center of India — no location set yet
const DEFAULT_ZOOM = 5;
const PICKED_ZOOM = 16;
const AREA_ZOOM = 15;

function ClickToPlace({ onChange }: { onChange: (point: GeoPoint) => void }) {
  useMapEvents({
    click(e) {
      onChange({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

// MapContainer's center/zoom props are read only on first mount — this
// recenters the already-created map instance whenever the value changes
// from outside the map itself (e.g. the "Use my location" GPS button).
function RecenterOnChange({ value }: { value: GeoPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), PICKED_ZOOM));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lng]);
  return null;
}

function ShowArea({ area }: { area: GeoPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (area) map.setView([area.lat, area.lng], AREA_ZOOM);
  }, [area, map]);
  return null;
}

export function LocationPickerMapInner({
  value,
  area,
  onChange,
}: {
  value: GeoPoint | null;
  area: GeoPoint | null;
  onChange: (point: GeoPoint) => void;
}) {
  const center: [number, number] = value ? [value.lat, value.lng] : DEFAULT_CENTER;

  return (
    <MapContainer center={center} zoom={value ? PICKED_ZOOM : DEFAULT_ZOOM} className="h-full w-full">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <ClickToPlace onChange={onChange} />
      <RecenterOnChange value={value} />
      <ShowArea area={area} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              onChange({ lat: pos.lat, lng: pos.lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}
