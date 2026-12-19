export interface GeocodedAddress {
  label: string;
  shortArea?: string;
  street?: string;
  lat: number;
  lng: number;
  isFallback: boolean;
}

export interface SearchAddressResponse {
  results: GeocodedAddress[];
  error: string | null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodedAddress> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat,
    )}&lon=${encodeURIComponent(lng)}&addressdetails=1`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error('Geocoding unavailable');
    }
    const data = (await response.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        city_district?: string;
      };
    };
    const shortArea =
      data.address?.suburb ||
      data.address?.neighbourhood ||
      data.address?.city_district ||
      undefined;
    return {
      label: data.display_name || `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      shortArea,
      street: data.address?.road,
      lat,
      lng,
      isFallback: false,
    };
  } catch {
    return {
      label: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      lat,
      lng,
      isFallback: true,
    };
  }
}

export async function searchAddress(
  query: string,
  cityName?: string,
  signal?: AbortSignal,
): Promise<SearchAddressResponse> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { results: [], error: null };
  }
  try {
    const locationSuffix = cityName ? `${cityName}, Pakistan` : 'Pakistan';
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=pk&limit=5&q=${encodeURIComponent(
      `${trimmed}, ${locationSuffix}`,
    )}`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      return {
        results: [],
        error: 'Address search is temporarily unavailable. You can drag the pin or use the dropdown.',
      };
    }
    const results = (await response.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
      };
    }>;
    return {
      results: results.map((item) => ({
        label: item.display_name,
        shortArea: item.address?.suburb || item.address?.neighbourhood,
        street: item.address?.road,
        lat: Number(item.lat),
        lng: Number(item.lon),
        isFallback: false,
      })),
      error: null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { results: [], error: null };
    }
    return {
      results: [],
      error: 'Unable to reach address search service. Please drag the pin or choose from the dropdown.',
    };
  }
}
