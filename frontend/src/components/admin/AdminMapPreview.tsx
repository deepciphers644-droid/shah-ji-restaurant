import { LiveDeliveryMap } from '../map/LiveDeliveryMap';

interface AdminMapPreviewProps {
  title: string;
  subtitle: string;
  primaryLabel: string;
  secondaryLabel?: string;
  lat: number;
  lng: number;
  pickupLat?: number;
  pickupLng?: number;
  riderLat?: number;
  riderLng?: number;
  riderLabel?: string;
  radiusKm?: number;
  badgeText?: string;
  showRoute?: boolean;
  footnote?: string;
}

export function AdminMapPreview({
  title,
  subtitle,
  primaryLabel,
  secondaryLabel,
  lat,
  lng,
  pickupLat,
  pickupLng,
  riderLat,
  riderLng,
  riderLabel,
  radiusKm,
  badgeText = 'Live Map',
  showRoute = false,
  footnote = 'OpenStreetMap live coverage view with server-side route calculation.',
}: AdminMapPreviewProps) {
  const pickupPoint =
    typeof pickupLat === 'number' && typeof pickupLng === 'number'
      ? { lat: pickupLat, lng: pickupLng, label: primaryLabel }
      : { lat, lng, label: primaryLabel };

  const destinationPoint =
    showRoute && secondaryLabel
      ? { lat, lng, label: secondaryLabel }
      : undefined;

  const riderPoint =
    typeof riderLat === 'number' && typeof riderLng === 'number'
      ? { lat: riderLat, lng: riderLng, label: riderLabel || 'Live Rider' }
      : undefined;

  return (
    <div className="bg-surface border border-border rounded-card shadow-card overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink truncate">{title}</p>
          <p className="text-xs text-muted truncate">{subtitle}</p>
        </div>
        <span className="px-2.5 py-1 rounded-pill bg-primary-soft text-primary-dark text-[11px] font-bold shrink-0">
          {badgeText}
        </span>
      </div>

      {/* Real Interactive Leaflet Map */}
      <LiveDeliveryMap
        pickup={pickupPoint}
        destination={destinationPoint}
        rider={riderPoint}
        radiusKm={showRoute ? undefined : radiusKm}
        heightClassName="h-60"
      />

      {/* Footer Coordinates + Note */}
      <div className="px-4 py-2.5 bg-cream/60 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{footnote}</span>
        <span className="font-semibold text-ink tabular-nums">
          {lat.toFixed(4)}° N, {lng.toFixed(4)}° E
          {typeof radiusKm === 'number' ? ` · ${radiusKm} km radius` : ''}
        </span>
      </div>
    </div>
  );
}
