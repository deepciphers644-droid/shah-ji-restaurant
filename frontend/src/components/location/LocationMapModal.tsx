import { CheckCircle2, MapPin, X, XCircle } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { GeocodedAddress } from '../../services/geocodingService';
import {
  calculateDistanceKm,
  checkServiceabilityFromCatalog,
  type BranchWithCoords,
  type ServiceabilityResult,
} from '../../services/locationService';
import type { Area, City } from '../../types';
import { Button, IconButton, Skeleton } from '../ui';
import { AddressSearchBox } from './AddressSearchBox';

const LazyLocationMap = lazy(() =>
  import('./LocationMap').then((mod) => ({ default: mod.LocationMap })),
);

interface LocationMapModalProps {
  open: boolean;
  mode: 'delivery' | 'pickup';
  city: City | null;
  cities?: City[];
  areas: Area[];
  branches: BranchWithCoords[];
  initialPin?: [number, number] | null;
  initialBranchId?: string;
  userCoords: { lat: number; lng: number } | null;
  locating: boolean;
  locationError: string | null;
  onLocateMe: () => Promise<{ lat: number; lng: number } | null>;
  onClose: () => void;
  onConfirmDelivery: (result: ServiceabilityResult, coords: [number, number]) => void;
  onConfirmPickup: (branch: BranchWithCoords) => void;
}

export function LocationMapModal({
  open,
  mode,
  city,
  cities,
  areas,
  branches,
  initialPin,
  initialBranchId,
  userCoords,
  locating,
  locationError,
  onLocateMe,
  onClose,
  onConfirmDelivery,
  onConfirmPickup,
}: LocationMapModalProps) {
  const defaultCenter: [number, number] = city
    ? [city.lat, city.lng]
    : [31.5204, 74.3587];

  const [pinPosition, setPinPosition] = useState<[number, number] | null>(
    initialPin ?? defaultCenter,
  );
  const [mapCenter, setMapCenter] = useState<[number, number]>(
    initialPin ?? defaultCenter,
  );
  const [mapZoom, setMapZoom] = useState<number>(initialPin ? 14 : city ? 12 : 7);
  const [pinResult, setPinResult] = useState<ServiceabilityResult | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);
  const [modalBranchId, setModalBranchId] = useState<string>(initialBranchId || '');
  const [mapFailed, setMapFailed] = useState(false);

  // Sync state when opening modal
  useEffect(() => {
    if (!open) return;
    setMapFailed(false);

    if (mode === 'delivery') {
      const startCoords: [number, number] = initialPin ?? defaultCenter;
      setPinPosition(startCoords);
      setMapCenter(startCoords);
      setMapZoom(initialPin ? 14 : city ? 12 : 11);
      setCheckingPin(true);
      const res = checkServiceabilityFromCatalog(
        { lat: startCoords[0], lng: startCoords[1] },
        areas,
        cities ?? (city ? [city] : []),
      );
      setPinResult(res);
      setCheckingPin(false);
    } else {
      const targetBranch = initialBranchId
        ? (branches.find((b) => b.id === initialBranchId) ?? null)
        : null;
      setModalBranchId(targetBranch?.id ?? '');
      if (targetBranch) {
        setMapCenter([targetBranch.lat, targetBranch.lng]);
        setMapZoom(13);
      } else {
        setMapCenter(defaultCenter);
        setMapZoom(city ? 12 : 6);
      }
    }
  }, [open, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle ESC & scroll lock
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handlePinMove = async (lat: number, lng: number) => {
    const next: [number, number] = [lat, lng];
    setPinPosition(next);
    setMapCenter(next);
    setMapZoom(14);
    setCheckingPin(true);
    const res = checkServiceabilityFromCatalog(
      { lat, lng },
      areas,
      cities ?? (city ? [city] : []),
    );
    setPinResult(res);
    setCheckingPin(false);
  };

  const handleSearchSelect = async (suggestion: GeocodedAddress) => {
    await handlePinMove(suggestion.lat, suggestion.lng);
  };

  const handleMapLocateMe = async () => {
    const coords = await onLocateMe();
    if (!coords) return;
    if (mode === 'delivery') {
      await handlePinMove(coords.lat, coords.lng);
    } else {
      let nearestBranch: BranchWithCoords | null = null;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (const b of branches) {
        const d = calculateDistanceKm(coords.lat, coords.lng, b.lat, b.lng);
        if (d < nearestDistance) {
          nearestDistance = d;
          nearestBranch = b;
        }
      }
      if (nearestBranch) {
        setModalBranchId(nearestBranch.id);
        setMapCenter([nearestBranch.lat, nearestBranch.lng]);
        setMapZoom(13);
      } else {
        setMapCenter([coords.lat, coords.lng]);
        setMapZoom(13);
      }
    }
  };

  const selectedModalBranch = branches.find((b) => b.id === modalBranchId) ?? null;

  const canConfirm =
    mode === 'delivery'
      ? Boolean(!checkingPin && pinResult?.serviceable && pinResult.area && pinPosition)
      : Boolean(selectedModalBranch);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'delivery' ? 'Choose from Map' : 'Nearest Outlet on Map'}
    >
      <div
        className="fixed inset-0 bg-ink/60 backdrop-blur-[2px] transition-opacity duration-200 ease-out"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Full-screen sheet on mobile, large modal on desktop */}
      <div className="relative z-10 w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-3xl bg-surface sm:border sm:border-border rounded-none sm:rounded-modal shadow-card-hover flex flex-col overflow-hidden [animation:modal-fade-scale_200ms_var(--ease-out)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-border shrink-0">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl text-ink uppercase tracking-tight">
              {mode === 'delivery' ? 'Choose from Map' : 'Nearest Outlet on Map'}
            </h2>
            <p className="text-[13px] text-muted">
              {city ? `${city.name} · ` : 'All sample cities · '}Sample coverage areas (demo)
            </p>
          </div>
          <IconButton variant="ghost" aria-label="Close map" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {mode === 'delivery' && (
            <AddressSearchBox
              cityName={city?.name}
              onSelectResult={handleSearchSelect}
            />
          )}

          <div className="h-[280px] sm:h-[380px] w-full">
            <Suspense fallback={<Skeleton className="w-full h-full rounded-card" />}>
              <LazyLocationMap
                mode={mode}
                center={mapCenter}
                zoom={mapZoom}
                pinPosition={pinPosition}
                onPinMove={mode === 'delivery' ? handlePinMove : undefined}
                areas={areas}
                branches={branches}
                selectedBranchId={modalBranchId}
                onSelectBranch={(branchId) => {
                  setModalBranchId(branchId);
                  const found = branches.find((b) => b.id === branchId);
                  if (found) {
                    setMapCenter([found.lat, found.lng]);
                    setMapZoom(14);
                  }
                }}
                userCoords={userCoords}
                onLocateMe={handleMapLocateMe}
                locating={locating}
                locationError={locationError}
                onMapLoadFailure={() => setMapFailed(true)}
              />
            </Suspense>
          </div>

          {mapFailed && (
            <p className="text-[13px] font-medium text-danger">
              Map could not load. Please close this window and choose from the dropdown list.
            </p>
          )}

          {/* Live result under map */}
          {mode === 'delivery' ? (
            <div aria-live="polite" className="rounded-card border border-border bg-cream p-3.5">
              {checkingPin ? (
                <p className="text-sm text-muted">Checking sample coverage area...</p>
              ) : pinResult?.serviceable && pinResult.area ? (
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-5 h-5 text-success shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5 text-sm">
                    <p className="font-bold text-ink">
                      Delivery available in {pinResult.area.name}
                      {pinResult.city?.name ? ` (${pinResult.city.name})` : ''}
                    </p>
                    <p className="text-[13px] text-body">
                      Delivery fee Rs. {pinResult.area.deliveryFee}, estimated time about{' '}
                      {pinResult.area.estimatedTimeMinutes} mins (sample values)
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <XCircle
                    className="w-5 h-5 text-danger shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-danger">
                    Delivery is not available at this pin. Please choose another location.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[13px] font-bold text-muted uppercase tracking-wide">
                {city ? `Outlets in ${city.name}` : 'All sample outlets'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto">
                {branches.map((branch) => {
                  const isSelected = branch.id === modalBranchId;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => {
                        setModalBranchId(branch.id);
                        setMapCenter([branch.lat, branch.lng]);
                        setMapZoom(14);
                      }}
                      className={`p-3 rounded-input border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary-soft border-primary ring-2 ring-[var(--color-accent,var(--color-warning))]'
                          : 'bg-cream border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-start gap-1.5 text-sm font-bold text-ink leading-snug">
                          <MapPin
                            className="w-4 h-4 text-primary shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{branch.name}</span>
                        </span>
                        {typeof branch.distanceKm === 'number' && (
                          <span className="text-[13px] font-bold text-primary whitespace-nowrap tabular-nums">
                            ~{branch.distanceKm} km
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-muted mt-1 pl-5">
                        {branch.address?.trim() || 'to be provided'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-4 border-t border-border bg-cream flex items-center justify-end gap-3 shrink-0">
          <Button variant="ghost" onClick={onClose} className="min-h-[48px]">
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!canConfirm}
            className="min-h-[48px]"
            onClick={() => {
              if (mode === 'delivery' && pinResult?.serviceable && pinPosition) {
                onConfirmDelivery(pinResult, pinPosition);
              } else if (mode === 'pickup' && selectedModalBranch) {
                onConfirmPickup(selectedModalBranch);
              }
            }}
          >
            Confirm location
          </Button>
        </div>
      </div>
    </div>
  );
}
