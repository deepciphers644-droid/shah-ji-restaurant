import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useToastContext as useToast } from './ToastContext';
import type { SavedLocation } from '../types';
import {
  cityNameToId,
  resolveCanonicalBranch,
  resolveCanonicalZone,
} from '../utils/locationAliases';
import { safeReadStorage, safeWriteStorage } from '../utils/validators';
import { useCatalog } from './CatalogContext';

const LOCATION_STORAGE_KEY = 'shag_location_v1';

function isValidSavedLocation(value: unknown): value is SavedLocation {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const validOrderType = candidate.orderType === 'delivery' || candidate.orderType === 'pickup';
  const hasCity = typeof candidate.cityId === 'string' && candidate.cityId.length > 0;
  if (!validOrderType || !hasCity) {
    return false;
  }
  if (candidate.orderType === 'pickup') {
    return typeof candidate.branchId === 'string' && candidate.branchId.length > 0;
  }
  return typeof candidate.areaId === 'string' && candidate.areaId.length > 0;
}

interface LocationContextValue {
  location: SavedLocation | null;
  hasSavedLocation: boolean;
  setLocation: (next: SavedLocation) => void;
  changeLocation: (next: SavedLocation) => void;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: ReactNode }) {
  const { zones, zonesSynced, branches, branchesSynced } = useCatalog();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const invalidToastKeyRef = useRef<string | null>(null);

  const [location, setLocationState] = useState<SavedLocation | null>(() =>
    safeReadStorage<SavedLocation | null>(LOCATION_STORAGE_KEY, null, (val): val is SavedLocation | null =>
      val === null ? true : isValidSavedLocation(val),
    ),
  );

  const setLocation = useCallback((next: SavedLocation) => {
    invalidToastKeyRef.current = null;
    setLocationState(next);
    safeWriteStorage(LOCATION_STORAGE_KEY, next);
  }, []);

  const changeLocation = useCallback(
    (next: SavedLocation) => {
      setLocation(next);
    },
    [setLocation],
  );

  const clearLocation = useCallback(() => {
    setLocationState(null);
    try {
      localStorage.removeItem(LOCATION_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Reconcile saved localStorage location with canonical live backend zones and branches
  useEffect(() => {
    if (!location) return;

    if (location.orderType === 'delivery' && zonesSynced) {
      const matchedZone = resolveCanonicalZone(location.areaId, zones, location.areaName);
      if (!matchedZone) {
        const key = `delivery:${location.areaId ?? location.areaName ?? ''}`;
        clearLocation();
        if (invalidToastKeyRef.current !== key) {
          invalidToastKeyRef.current = key;
          showToast(
            'Your saved delivery area is no longer available. Please choose a new location.',
            'info',
          );
        }
        if (pathname !== '/location' && !pathname.startsWith('/admin') && !pathname.startsWith('/rider')) {
          navigate('/location', { replace: true });
        }
        return;
      }

      const nextCityId = cityNameToId(matchedZone.cityName);
      const needsSync =
        location.areaId !== matchedZone.id ||
        location.areaName !== matchedZone.areaName ||
        location.cityId !== nextCityId ||
        location.cityName !== matchedZone.cityName ||
        location.deliveryFee !== matchedZone.deliveryChargePkr ||
        location.estimatedTimeMinutes !== matchedZone.estimatedMinutes;

      if (needsSync) {
        const updated: SavedLocation = {
          ...location,
          cityId: nextCityId,
          cityName: matchedZone.cityName,
          areaId: matchedZone.id,
          areaName: matchedZone.areaName,
          deliveryFee: matchedZone.deliveryChargePkr,
          estimatedTimeMinutes: matchedZone.estimatedMinutes,
          addressLabel: `${matchedZone.cityName}, ${matchedZone.areaName}`,
          updatedAt: new Date().toISOString(),
        };
        setLocationState(updated);
        safeWriteStorage(LOCATION_STORAGE_KEY, updated);
      }
      return;
    }

    if (location.orderType === 'pickup' && branchesSynced) {
      const matchedBranch = resolveCanonicalBranch(
        location.branchId,
        branches,
        location.branchName,
      );
      if (!matchedBranch) {
        const key = `pickup:${location.branchId ?? location.branchName ?? ''}`;
        clearLocation();
        if (invalidToastKeyRef.current !== key) {
          invalidToastKeyRef.current = key;
          showToast(
            'Your saved pick-up outlet is no longer available. Please choose another branch.',
            'info',
          );
        }
        if (pathname !== '/location' && !pathname.startsWith('/admin') && !pathname.startsWith('/rider')) {
          navigate('/location', { replace: true });
        }
        return;
      }

      const nextCityId = cityNameToId(matchedBranch.cityName);
      const needsSync =
        location.branchId !== matchedBranch.id ||
        location.branchName !== matchedBranch.name ||
        location.branchAddress !== matchedBranch.address ||
        location.cityId !== nextCityId ||
        location.cityName !== matchedBranch.cityName;

      if (needsSync) {
        const updated: SavedLocation = {
          ...location,
          cityId: nextCityId,
          cityName: matchedBranch.cityName,
          areaName: matchedBranch.areaName,
          branchId: matchedBranch.id,
          branchName: matchedBranch.name,
          branchAddress: matchedBranch.address,
          updatedAt: new Date().toISOString(),
        };
        setLocationState(updated);
        safeWriteStorage(LOCATION_STORAGE_KEY, updated);
      }
    }
  }, [location, zones, zonesSynced, branches, branchesSynced, clearLocation, showToast, navigate, pathname]);

  const value = useMemo<LocationContextValue>(
    () => ({
      location,
      hasSavedLocation: Boolean(location),
      setLocation,
      changeLocation,
      clearLocation,
    }),
    [location, setLocation, changeLocation, clearLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used within LocationProvider');
  }
  return ctx;
}
