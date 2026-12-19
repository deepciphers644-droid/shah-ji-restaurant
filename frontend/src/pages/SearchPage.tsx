import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { MenuProductCard } from '../components/menu';
import {
  Button,
  Card,
  Chip,
  Input,
  ProductCardSkeleton,
  SectionHeading,
} from '../components/ui';
import { menuKeys } from '../lib/queryClient';
import { searchProducts } from '../services/menuService';

const SUGGESTED_QUERIES = [
  'Pizza',
  'BBQ',
  'Burgers',
  'Shawarma',
  'Fries',
  'Hot Deals',
] as const;

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const trimmedQuery = query.trim();

  const [inputValue, setInputValue] = useState(query);

  // Sync input when URL query changes (e.g., from Header search bar)
  useEffect(() => {
    setInputValue(query);
  }, [query]);

  const { data: results = [], isLoading: loading } = useQuery({
    queryKey: menuKeys.search(trimmedQuery),
    queryFn: () => searchProducts(trimmedQuery),
    enabled: Boolean(trimmedQuery),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  };

  const applySuggestion = (term: string) => {
    setInputValue(term);
    setSearchParams({ q: term });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <SectionHeading
          as="h1"
          title="Search Results"
          subtitle="Search across sample item names, descriptions, and menu categories."
        />

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="flex-1">
            <Input
              type="search"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search for pizza, burgers, shawarma, BBQ..."
              aria-label="Search menu items"
              leftIcon={<Search className="w-4 h-4" />}
              rightSlot={
                inputValue ? (
                  <button
                    type="button"
                    onClick={() => {
                      setInputValue('');
                      setSearchParams({});
                    }}
                    aria-label="Clear search query"
                    className="p-1.5 rounded-pill text-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : undefined
              }
            />
          </div>
          <Button type="submit" className="sm:self-start">
            Search
          </Button>
        </form>
      </div>

      {!trimmedQuery ? (
        <Card className="p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-ink">Try a search term</h2>
            <p className="text-sm text-body">
              Enter a keyword above or pick one of the common category terms below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((term) => (
              <Chip key={term} onClick={() => applySuggestion(term)}>
                {term}
              </Chip>
            ))}
          </div>
        </Card>
      ) : loading ? (
        <div className="space-y-6">
          <p className="text-sm text-muted">Searching menu...</p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        </div>
      ) : results.length === 0 ? (
        <Card className="p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-ink">No results found</h2>
            <p className="text-body">
              We found <span className="font-bold tabular-nums">0</span> items matching
              &ldquo;<span className="font-bold text-ink">{trimmedQuery}</span>&rdquo;.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-muted">Try searching for:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUERIES.map((term) => (
                <Chip key={term} onClick={() => applySuggestion(term)}>
                  {term}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <Link to="/menu">
              <Button variant="secondary">Browse full menu</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-body">
            Found{' '}
            <span className="font-bold text-ink tabular-nums">{results.length}</span>{' '}
            {results.length === 1 ? 'result' : 'results'} for &ldquo;
            <span className="font-bold text-ink">{trimmedQuery}</span>&rdquo;
          </p>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {results.map((product) => (
              <MenuProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
