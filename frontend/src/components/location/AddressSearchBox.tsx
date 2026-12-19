import { Loader2, MapPin, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { searchAddress, type GeocodedAddress } from '../../services/geocodingService';
import { Input } from '../ui';

interface AddressSearchBoxProps {
  cityName?: string;
  onSelectResult: (result: GeocodedAddress) => void;
}

export function AddressSearchBox({ cityName, onSelectResult }: AddressSearchBoxProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodedAddress[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setError(null);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      const response = await searchAddress(trimmed, cityName, controller.signal);
      if (cancelled || controller.signal.aborted) return;
      setResults(response.results);
      setError(response.error);
      setHasSearched(true);
      setLoading(false);
    }, 400);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, cityName]);

  return (
    <div className="relative space-y-1.5">
      <Input
        label="Search street or landmark"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={
          cityName
            ? `Search in ${cityName}, Pakistan...`
            : 'Search street or area in Pakistan...'
        }
        className="min-h-[48px]"
        leftIcon={<Search className="w-4 h-4" />}
        rightSlot={
          loading ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin mr-1" aria-label="Searching" />
          ) : undefined
        }
      />

      {error && (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      )}

      {!loading && !error && hasSearched && results.length === 0 && (
        <p className="text-[13px] text-muted">
          No results found for &ldquo;{query.trim()}&rdquo;. Try moving the pin on the map.
        </p>
      )}

      {results.length > 0 && (
        <ul
          aria-label="Address suggestions"
          className="absolute z-[500] w-full bg-surface border border-border rounded-card shadow-card-hover divide-y divide-border overflow-hidden max-h-52 overflow-y-auto"
        >
          {results.map((item, idx) => (
            <li key={`${item.lat}-${item.lng}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onSelectResult(item);
                  setResults([]);
                  setHasSearched(false);
                  setQuery('');
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-cream transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <span className="text-sm text-body leading-snug">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
