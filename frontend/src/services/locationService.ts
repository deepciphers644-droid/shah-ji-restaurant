import { sampleAreas, sampleCities } from '../data/areas';
import { sampleBranches } from '../data/branches';
import type { Area, Branch, City } from '../types';
import type { AdminBranch, AdminDeliveryZone } from '../types/admin';
import {
  cityNameToId,
  deriveAreasFromCatalog,
  deriveCitiesFromCatalog,
  normalizeLegacyZoneId,
} from '../utils/locationAliases';

export interface ServiceabilityResult {
  serviceable: boolean;
  city: City | null;
  area: Area | null;
  distanceKm: number | null;
  label: string;
}

export type ServiceabilityQuery =
  | { areaId: string }
  | { lat: number; lng: number };

export interface BranchWithCoords extends Branch {
  lat: number;
  lng: number;
  cityName: string;
  areaName: string;
  distanceKm?: number;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function getCitiesFromCatalog(
  zones: AdminDeliveryZone[],
  branches: AdminBranch[],
  useFallback = true,
): City[] {
  if (zones.length > 0 || branches.length > 0) {
    return deriveCitiesFromCatalog(zones, branches);
  }
  if (!useFallback) return [];
  const activeCityIds = new Set(sampleAreas.map((area) => area.cityId));
  return sampleCities.filter((city) => activeCityIds.has(city.id));
}

export function getAreasFromCatalog(
  zones: AdminDeliveryZone[],
  cityId?: string,
  useFallback = true,
): Area[] {
  const source =
    zones.length > 0
      ? deriveAreasFromCatalog(zones)
      : useFallback
        ? [...sampleAreas]
        : [];
  if (!cityId) return source;
  return source.filter((area) => area.cityId === cityId);
}

export function getBranchesFromCatalog(
  branches: AdminBranch[],
  zones: AdminDeliveryZone[],
  cityId?: string,
  userCoords?: { lat: number; lng: number } | null,
  useFallback = true,
): BranchWithCoords[] {
  let enriched: BranchWithCoords[];

  if (branches.length > 0) {
    const zoneByBranchId = new Map<string, AdminDeliveryZone>();
    for (const z of zones) {
      if (z.branchId && !zoneByBranchId.has(z.branchId)) {
        zoneByBranchId.set(z.branchId, z);
      }
    }
    const filtered = cityId
      ? branches.filter((b) => cityNameToId(b.cityName) === cityId)
      : branches;
    enriched = filtered.map((b) => {
      const matchedZone =
        zoneByBranchId.get(b.id) ??
        zones.find(
          (z) =>
            z.cityName.toLowerCase() === b.cityName.toLowerCase() &&
            z.areaName.toLowerCase() === b.areaName.toLowerCase(),
        );
      const distanceKm = userCoords
        ? Number(calculateDistanceKm(userCoords.lat, userCoords.lng, b.lat, b.lng).toFixed(2))
        : undefined;
      return {
        id: b.id,
        cityId: cityNameToId(b.cityName),
        areaId: matchedZone?.id ?? '',
        name: b.name,
        address: b.address,
        hours: b.openingHours,
        directionsDisabled: /to be provided|sample/i.test(b.address),
        lat: b.lat,
        lng: b.lng,
        cityName: b.cityName,
        areaName: b.areaName,
        distanceKm,
      };
    });
  } else if (useFallback) {
    const areaMap = new Map(sampleAreas.map((area) => [area.id, area]));
    const cityMap = new Map(sampleCities.map((city) => [city.id, city]));
    const filtered = cityId
      ? sampleBranches.filter((branch) => branch.cityId === cityId)
      : sampleBranches;
    enriched = filtered.map((branch) => {
      const area = areaMap.get(branch.areaId);
      const city = cityMap.get(branch.cityId);
      const lat = area?.lat ?? city?.lat ?? 31.5204;
      const lng = area?.lng ?? city?.lng ?? 74.3587;
      const distanceKm = userCoords
        ? Number(calculateDistanceKm(userCoords.lat, userCoords.lng, lat, lng).toFixed(2))
        : undefined;
      return {
        ...branch,
        lat,
        lng,
        cityName: city?.name ?? '',
        areaName: area?.name ?? '',
        distanceKm,
      };
    });
  } else {
    enriched = [];
  }

  if (userCoords) {
    enriched.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }
  return enriched;
}

export function checkServiceabilityFromCatalog(
  query: ServiceabilityQuery,
  areas: Area[],
  cities: City[],
  label = 'Delivery coverage areas',
): ServiceabilityResult {
  const cityMap = new Map(cities.map((city) => [city.id, city]));

  if ('areaId' in query) {
    const normalizedId = normalizeLegacyZoneId(query.areaId);
    const area =
      areas.find((item) => item.id === query.areaId || item.id === normalizedId) ?? null;
    if (area) {
      return {
        serviceable: true,
        city: cityMap.get(area.cityId) ?? null,
        area,
        distanceKm: 0,
        label,
      };
    }
    return {
      serviceable: false,
      city: null,
      area: null,
      distanceKm: null,
      label,
    };
  }

  const { lat, lng } = query;
  let closestArea: Area | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  let closestServiceableArea: Area | null = null;
  let closestServiceableDistance = Number.POSITIVE_INFINITY;

  for (const area of areas) {
    const distance = calculateDistanceKm(lat, lng, area.lat, area.lng);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestArea = area;
    }
    if (distance <= area.radiusKm && distance < closestServiceableDistance) {
      closestServiceableDistance = distance;
      closestServiceableArea = area;
    }
  }

  if (closestServiceableArea) {
    return {
      serviceable: true,
      city: cityMap.get(closestServiceableArea.cityId) ?? null,
      area: closestServiceableArea,
      distanceKm: Number(closestServiceableDistance.toFixed(2)),
      label,
    };
  }

  return {
    serviceable: false,
    city: closestArea ? (cityMap.get(closestArea.cityId) ?? null) : null,
    area: closestArea,
    distanceKm: Number.isFinite(closestDistance) ? Number(closestDistance.toFixed(2)) : null,
    label,
  };
}

export async function getCities(): Promise<City[]> {
  return getCitiesFromCatalog([], [], true);
}

export async function getAreas(cityId?: string): Promise<Area[]> {
  return getAreasFromCatalog([], cityId, true);
}

export async function getAreaById(id: string): Promise<Area | null> {
  const normalized = normalizeLegacyZoneId(id);
  return sampleAreas.find((area) => area.id === id || area.id === normalized) ?? null;
}

export async function getBranches(cityId?: string): Promise<Branch[]> {
  if (!cityId) return [...sampleBranches];
  return sampleBranches.filter((branch) => branch.cityId === cityId);
}

export async function getBranchesWithLocations(
  cityId?: string,
  userCoords?: { lat: number; lng: number } | null,
): Promise<BranchWithCoords[]> {
  return getBranchesFromCatalog([], [], cityId, userCoords, true);
}

export async function getBranchById(id: string): Promise<Branch | null> {
  return sampleBranches.find((branch) => branch.id === id) ?? null;
}

export async function checkServiceability(
  query: ServiceabilityQuery,
): Promise<ServiceabilityResult> {
  return checkServiceabilityFromCatalog(
    query,
    sampleAreas,
    sampleCities,
    'Sample coverage areas (demo)',
  );
}

export const locationService = {
  calculateDistanceKm,
  getCities,
  getAreas,
  getAreaById,
  getBranches,
  getBranchesWithLocations,
  getBranchById,
  checkServiceability,
  getCitiesFromCatalog,
  getAreasFromCatalog,
  getBranchesFromCatalog,
  checkServiceabilityFromCatalog,
};
