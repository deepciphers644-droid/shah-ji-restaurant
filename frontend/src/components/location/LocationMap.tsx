import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, MapPinOff } from 'lucide-react';
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { BranchWithCoords } from '../../services/locationService';
import type { Area } from '../../types';
import { Button } from '../ui';

function getCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function createPinIcon(colorVar: string, isSelected = true): L.DivIcon {
  const fill = getCssVar(colorVar, 'currentColor');
  const stroke = getCssVar('--color-on-primary', 'Canvas');
  const size = isSelected ? 36 : 28;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="${fill}" stroke="${stroke}" stroke-width="1.75"/>
      <circle cx="12" cy="9" r="2.75" fill="${stroke}"/>
    </svg>`,
  });
}

class MapErrorBoundary extends Component<
  { fallback: ReactNode; onError?: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function MapViewportSync({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [map, center, zoom]);

  return null;
}

function DeliveryMapInteraction({
  onPinMove,
}: {
  onPinMove: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPinMove(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface LocationMapProps {
  mode: 'delivery' | 'pickup';
  center: [number, number];
  zoom?: number;
  pinPosition?: [number, number] | null;
  onPinMove?: (lat: number, lng: number) => void;
  areas?: Area[];
  branches?: BranchWithCoords[];
  selectedBranchId?: string;
  onSelectBranch?: (branchId: string) => void;
  userCoords?: { lat: number; lng: number } | null;
  onLocateMe: () => void;
  locating: boolean;
  locationError: string | null;
  onMapLoadFailure?: () => void;
  className?: string;
}

export function LocationMap({
  mode,
  center,
  zoom = 12,
  pinPosition,
  onPinMove,
  areas = [],
  branches = [],
  selectedBranchId,
  onSelectBranch,
  userCoords,
  onLocateMe,
  locating,
  locationError,
  onMapLoadFailure,
  className = '',
}: LocationMapProps) {
  const [tileErrors, setTileErrors] = useState(0);
  const [mapFailed, setMapFailed] = useState(false);
  const markerRef = useRef<L.Marker>(null);

  const primaryPinIcon = useMemo(() => createPinIcon('--color-primary', true), []);
  const branchIcon = useMemo(() => createPinIcon('--color-ink', false), []);
  const selectedBranchIcon = useMemo(() => createPinIcon('--color-primary', true), []);
  const userIcon = useMemo(() => createPinIcon('--color-success', false), []);
  const primaryColor = useMemo(() => getCssVar('--color-primary', 'currentColor'), []);

  const handleTileError = () => {
    setTileErrors((prev) => {
      const next = prev + 1;
      if (next >= 6) {
        setMapFailed(true);
        onMapLoadFailure?.();
      }
      return next;
    });
  };

  const fallbackUi = (
    <div
      className={`w-full h-full min-h-[280px] bg-cream border border-border rounded-card flex flex-col items-center justify-center p-6 text-center space-y-3 ${className}`}
    >
      <MapPinOff className="w-8 h-8 text-primary" aria-hidden="true" />
      <div className="space-y-1 max-w-sm">
        <p className="font-display text-xl text-ink uppercase">Map unavailable</p>
        <p className="text-sm text-body">
          Map tiles could not load right now. Please close this dialog and use the dropdown list
          instead.
        </p>
      </div>
    </div>
  );

  if (mapFailed) {
    return fallbackUi;
  }

  return (
    <div
      className={`relative w-full h-full min-h-[280px] rounded-card overflow-hidden border border-border bg-cream ${className}`}
    >
      <MapErrorBoundary
        fallback={fallbackUi}
        onError={() => {
          setMapFailed(true);
          onMapLoadFailure?.();
        }}
      >
        <MapContainer
          center={center}
          zoom={zoom}
          zoomControl={true}
          className="w-full h-full min-h-[280px] z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: handleTileError,
            }}
          />

          <MapViewportSync center={center} zoom={zoom} />

          {mode === 'delivery' && onPinMove && (
            <DeliveryMapInteraction onPinMove={onPinMove} />
          )}

          {mode === 'delivery' &&
            areas.map((area) => (
              <Circle
                key={area.id}
                center={[area.lat, area.lng]}
                radius={area.radiusKm * 1000}
                pathOptions={{
                  color: primaryColor,
                  fillColor: primaryColor,
                  fillOpacity: 0.06,
                  weight: 1,
                  dashArray: '4 4',
                }}
              />
            ))}

          {mode === 'delivery' && pinPosition && (
            <Marker
              ref={markerRef}
              position={pinPosition}
              icon={primaryPinIcon}
              draggable={Boolean(onPinMove)}
              eventHandlers={{
                dragend() {
                  const marker = markerRef.current;
                  if (marker && onPinMove) {
                    const pos = marker.getLatLng();
                    onPinMove(pos.lat, pos.lng);
                  }
                },
              }}
            >
              <Popup>
                <span className="text-[13px] font-medium text-ink">
                  Drag pin or tap map to move
                </span>
              </Popup>
            </Marker>
          )}

          {mode === 'pickup' &&
            branches.map((branch) => {
              const isSelected = branch.id === selectedBranchId;
              return (
                <Marker
                  key={branch.id}
                  position={[branch.lat, branch.lng]}
                  icon={isSelected ? selectedBranchIcon : branchIcon}
                  eventHandlers={{
                    click() {
                      onSelectBranch?.(branch.id);
                    },
                  }}
                >
                  <Popup>
                    <div className="space-y-1 text-[13px]">
                      <p className="font-bold text-ink">{branch.name}</p>
                      <p className="text-body">{branch.address || 'to be provided'}</p>
                      {typeof branch.distanceKm === 'number' && (
                        <p className="text-muted">~{branch.distanceKm} km away</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}

          {userCoords && (
            <Marker position={[userCoords.lat, userCoords.lng]} icon={userIcon}>
              <Popup>
                <span className="text-[13px] font-medium text-ink">Your current location</span>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </MapErrorBoundary>

      <div className="absolute bottom-4 right-4 z-[400] flex flex-col items-end gap-2 max-w-[260px]">
        {locationError && (
          <div
            role="alert"
            className="bg-surface/95 border border-danger/40 rounded-input px-3 py-2 text-[13px] text-danger shadow-card"
          >
            {locationError}
          </div>
        )}
        <Button
          type="button"
          variant="dark"
          size="md"
          loading={locating}
          onClick={onLocateMe}
          leftIcon={<LocateFixed className="w-4 h-4" aria-hidden="true" />}
          className="min-h-[48px] shadow-card-hover text-[13px]"
        >
          Use my current location
        </Button>
      </div>

      {tileErrors > 0 && tileErrors < 6 && (
        <span className="sr-only">Some map tiles failed to load.</span>
      )}
    </div>
  );
}
