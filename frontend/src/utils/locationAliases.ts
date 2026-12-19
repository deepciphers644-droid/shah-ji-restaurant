import { sampleCities } from '../data/areas';
import type { Area, City } from '../types';
import type { AdminBranch, AdminDeliveryZone } from '../types/admin';

/**
 * Legacy storefront area IDs -> canonical backend zone IDs.
 * Keeps existing saved `localStorage` locations working after switching to live backend zones.
 */
export const LEGACY_ZONE_ID_ALIASES: Record<string, string> = {
  'area-lhr-johar-town': 'zone-area-lhr-johar-town',
  'area-lhr-gulberg': 'zone-area-lhr-gulberg',
  'area-lhr-ali-town': 'zone-area-lhr-ali-town',
  'area-lhr-thokar': 'zone-area-lhr-thokar',
  'area-lhr-raiwind': 'zone-area-lhr-raiwind',
  'area-lhr-bahria-town': 'zone-area-lhr-bahria-town',
  'area-lhr-bahria-orchard': 'zone-area-lhr-bahria-orchard',
  'area-khi-clifton': 'zone-area-khi-clifton',
  'area-khi-dha': 'zone-area-khi-dha',
  'area-khi-gulshan': 'zone-area-khi-gulshan',
  'area-isb-f10': 'zone-area-isb-f10',
  'area-isb-blue-area': 'zone-area-isb-blue-area',
  'area-isb-g8': 'zone-area-isb-g8',
  'area-isb-i10': 'zone-area-isb-i10',
  'area-fsd-khayaban': 'zone-area-fsd-khayaban',
  'area-fsd-gma': 'zone-area-fsd-gma',
  'area-fsd-gulshan-iqbal': 'zone-area-fsd-gulshan-iqbal',
};

const KNOWN_CITY_CENTERS = new Map(
  sampleCities.map((c) => [c.name.toLowerCase(), c]),
);

export function cityNameToId(cityName: string): string {
  const normalized = cityName.trim().toLowerCase();
  const known = KNOWN_CITY_CENTERS.get(normalized);
  if (known) return known.id;
  const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `city-${slug || 'other'}`;
}

export function normalizeLegacyZoneId(rawId: string): string {
  const trimmed = rawId.trim();
  if (LEGACY_ZONE_ID_ALIASES[trimmed]) {
    return LEGACY_ZONE_ID_ALIASES[trimmed];
  }
  if (trimmed.startsWith('area-')) {
    return `zone-${trimmed}`;
  }
  return trimmed;
}

export function resolveCanonicalZone(
  rawId: string | undefined,
  zones: AdminDeliveryZone[],
  fallbackAreaName?: string,
): AdminDeliveryZone | null {
  if (rawId) {
    const trimmed = rawId.trim();
    const canonical = normalizeLegacyZoneId(trimmed);
    const matched = zones.find((z) => z.id === canonical || z.id === trimmed);
    if (matched) return matched;
  }
  if (fallbackAreaName?.trim()) {
    const lower = fallbackAreaName.trim().toLowerCase();
    return zones.find((z) => z.areaName.toLowerCase() === lower) ?? null;
  }
  return null;
}

export function resolveCanonicalBranch(
  rawId: string | undefined,
  branches: AdminBranch[],
  fallbackBranchName?: string,
): AdminBranch | null {
  if (rawId) {
    const trimmed = rawId.trim();
    const matched = branches.find((b) => b.id === trimmed);
    if (matched) return matched;
  }
  if (fallbackBranchName?.trim()) {
    const lower = fallbackBranchName.trim().toLowerCase();
    return branches.find((b) => b.name.toLowerCase() === lower) ?? null;
  }
  return null;
}

export function deriveCitiesFromCatalog(
  zones: AdminDeliveryZone[],
  branches: AdminBranch[],
): City[] {
  const cityMap = new Map<string, { name: string; lats: number[]; lngs: number[] }>();

  const pushCity = (cityName: string, lat: number, lng: number) => {
    const trimmed = cityName.trim();
    if (!trimmed) return;
    const id = cityNameToId(trimmed);
    const entry = cityMap.get(id);
    if (entry) {
      if (Number.isFinite(lat)) entry.lats.push(lat);
      if (Number.isFinite(lng)) entry.lngs.push(lng);
    } else {
      cityMap.set(id, {
        name: trimmed,
        lats: Number.isFinite(lat) ? [lat] : [],
        lngs: Number.isFinite(lng) ? [lng] : [],
      });
    }
  };

  for (const zone of zones) {
    pushCity(zone.cityName, zone.lat, zone.lng);
  }
  for (const branch of branches) {
    pushCity(branch.cityName, branch.lat, branch.lng);
  }

  const preferredOrder = ['city-karachi', 'city-lahore', 'city-islamabad', 'city-faisalabad'];
  const cities: City[] = Array.from(cityMap.entries()).map(([id, entry]) => {
    const known = KNOWN_CITY_CENTERS.get(entry.name.toLowerCase());
    const avgLat =
      entry.lats.length > 0
        ? entry.lats.reduce((a, b) => a + b, 0) / entry.lats.length
        : 31.5204;
    const avgLng =
      entry.lngs.length > 0
        ? entry.lngs.reduce((a, b) => a + b, 0) / entry.lngs.length
        : 74.3587;
    return {
      id,
      name: entry.name,
      lat: known?.lat ?? avgLat,
      lng: known?.lng ?? avgLng,
    };
  });

  cities.sort((a, b) => {
    const ia = preferredOrder.indexOf(a.id);
    const ib = preferredOrder.indexOf(b.id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.name.localeCompare(b.name);
  });

  return cities;
}

export function deriveAreasFromCatalog(zones: AdminDeliveryZone[]): Area[] {
  return zones.map((zone) => ({
    id: zone.id,
    cityId: cityNameToId(zone.cityName),
    name: zone.areaName,
    lat: zone.lat,
    lng: zone.lng,
    radiusKm: zone.radiusKm,
    deliveryFee: zone.deliveryChargePkr,
    estimatedTimeMinutes: zone.estimatedMinutes,
  }));
}
