import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiUrl } from '../../lib/apiClient';

export interface MapPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface LiveDeliveryMapProps {
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  rider?: MapPoint | null;
  radiusKm?: number;
  heightClassName?: string;
  onRouteComputed?: (info: { distanceKm: number; etaMinutes: number; source: string }) => void;
}

function createPinIcon(color: string, emoji: string, title: string) {
  return L.divIcon({
    className: 'shahji-map-pin',
    html: `<div title="${title.replaceAll('"', '&quot;')}" style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${color};color:#fff;border:2.5px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.22);font-size:15px;line-height:1;">${emoji}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

const pickupIcon = createPinIcon('#D62828', '🏪', 'Branch Pickup');
const destinationIcon = createPinIcon('#F59E0B', '📍', 'Customer Destination');
const riderIcon = createPinIcon('#15803D', '🛵', 'Live Rider');

export function LiveDeliveryMap({
  pickup,
  destination,
  rider,
  radiusKm,
  heightClassName = 'h-60',
  onRouteComputed,
}: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [routeMeta, setRouteMeta] = useState<{ distanceKm: number; etaMinutes: number; source: string } | null>(null);
  const [tileError, setTileError] = useState(false);

  const center = useMemo<[number, number]>(() => {
    if (rider && Number.isFinite(rider.lat) && Number.isFinite(rider.lng)) {
      return [rider.lat, rider.lng];
    }
    if (pickup && Number.isFinite(pickup.lat) && Number.isFinite(pickup.lng)) {
      return [pickup.lat, pickup.lng];
    }
    if (destination && Number.isFinite(destination.lat) && Number.isFinite(destination.lng)) {
      return [destination.lat, destination.lng];
    }
    return [31.47, 74.273];
  }, [rider, pickup, destination]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    tileLayer.on('tileerror', () => {
      setTileError(true);
    });
    tileLayer.addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch server-side route when >= 2 waypoints exist
  const routeKey = `${rider?.lat?.toFixed(4) ?? ''},${rider?.lng?.toFixed(4) ?? ''}|${pickup?.lat?.toFixed(4) ?? ''},${pickup?.lng?.toFixed(4) ?? ''}|${destination?.lat?.toFixed(4) ?? ''},${destination?.lng?.toFixed(4) ?? ''}`;

  useEffect(() => {
    const validPoints = [rider, pickup, destination].filter(
      (p): p is MapPoint => Boolean(p && Number.isFinite(p.lat) && Number.isFinite(p.lng)),
    );
    if (validPoints.length < 2) {
      setRouteCoords([]);
      setRouteMeta(null);
      return;
    }

    const params = new URLSearchParams();
    if (rider && Number.isFinite(rider.lat) && Number.isFinite(rider.lng)) {
      params.set('riderLat', String(rider.lat));
      params.set('riderLng', String(rider.lng));
    }
    if (pickup && Number.isFinite(pickup.lat) && Number.isFinite(pickup.lng)) {
      params.set('pickupLat', String(pickup.lat));
      params.set('pickupLng', String(pickup.lng));
    }
    if (destination && Number.isFinite(destination.lat) && Number.isFinite(destination.lng)) {
      params.set('destLat', String(destination.lat));
      params.set('destLng', String(destination.lng));
    }

    let cancelled = false;
    void fetch(apiUrl(`/api/routing/route?${params.toString()}`))
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { coordinates?: [number, number][]; distanceKm?: number; etaMinutes?: number; source?: string } } | null) => {
        if (cancelled || !json?.data) return;
        const coords = json.data.coordinates ?? [];
        setRouteCoords(coords);
        if (
          typeof json.data.distanceKm === 'number' &&
          typeof json.data.etaMinutes === 'number'
        ) {
          const info = {
            distanceKm: json.data.distanceKm,
            etaMinutes: json.data.etaMinutes,
            source: json.data.source ?? 'haversine-fallback',
          };
          setRouteMeta(info);
          onRouteComputed?.(info);
        }
      })
      .catch(() => {
        // Fallback straight line drawn below
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // Update markers, circle, polyline, and bounds
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    if (pickup && Number.isFinite(pickup.lat) && Number.isFinite(pickup.lng)) {
      const marker = L.marker([pickup.lat, pickup.lng], { icon: pickupIcon }).bindPopup(
        pickup.label || 'Branch Pickup',
      );
      layer.addLayer(marker);
      boundsPoints.push([pickup.lat, pickup.lng]);

      if (typeof radiusKm === 'number' && radiusKm > 0) {
        const circle = L.circle([pickup.lat, pickup.lng], {
          radius: radiusKm * 1000,
          color: '#D62828',
          weight: 1.5,
          dashArray: '5 4',
          fillColor: '#D62828',
          fillOpacity: 0.09,
        });
        layer.addLayer(circle);
      }
    }

    if (destination && Number.isFinite(destination.lat) && Number.isFinite(destination.lng)) {
      const marker = L.marker([destination.lat, destination.lng], {
        icon: destinationIcon,
      }).bindPopup(destination.label || 'Customer Destination');
      layer.addLayer(marker);
      boundsPoints.push([destination.lat, destination.lng]);
    }

    if (rider && Number.isFinite(rider.lat) && Number.isFinite(rider.lng)) {
      const marker = L.marker([rider.lat, rider.lng], { icon: riderIcon }).bindPopup(
        rider.label || 'Live Rider Location',
      );
      layer.addLayer(marker);
      boundsPoints.push([rider.lat, rider.lng]);
    }

    if (routeCoords.length >= 2) {
      layer.addLayer(
        L.polyline(routeCoords, {
          color: '#D62828',
          weight: 4,
          opacity: 0.85,
          dashArray: routeMeta?.source === 'osrm' ? undefined : '6 5',
        }),
      );
    } else if (boundsPoints.length >= 2) {
      layer.addLayer(
        L.polyline(boundsPoints, {
          color: '#D62828',
          weight: 3,
          opacity: 0.7,
          dashArray: '6 5',
        }),
      );
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], typeof radiusKm === 'number' ? 12 : 14);
    }
  }, [pickup, destination, rider, radiusKm, routeCoords, routeMeta]);

  return (
    <div className="relative w-full overflow-hidden bg-[#FBF4E8]">
      <div ref={containerRef} className={`${heightClassName} w-full z-0`} />
      {routeMeta && (
        <div className="absolute top-2.5 left-2.5 z-[400] flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-pill bg-surface/95 border border-border text-[11px] font-bold text-ink shadow-sm tabular-nums">
            {routeMeta.distanceKm.toFixed(1)} km · ~{routeMeta.etaMinutes} min ETA
          </span>
        </div>
      )}
      {tileError && (
        <div className="absolute bottom-2 right-2 z-[400] px-2 py-0.5 rounded bg-surface/90 border border-border text-[10px] text-muted">
          Map tiles unavailable offline — pins &amp; route active
        </div>
      )}
    </div>
  );
}
