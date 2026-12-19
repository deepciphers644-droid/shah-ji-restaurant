import { Check, ChevronDown, MapPin, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Area } from '../../types';

interface AreaSearchSelectProps {
  areas: Area[];
  selectedAreaId: string;
  onSelect: (area: Area) => void;
  cityName?: string;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  openUpward?: boolean;
}

export function AreaSearchSelect({
  areas,
  selectedAreaId,
  onSelect,
  cityName,
  label = 'Select your area',
  placeholder = 'Select your area',
  disabled = false,
  openUpward = false,
}: AreaSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerId = useId();
  const listboxId = useId();

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === selectedAreaId) ?? null,
    [areas, selectedAreaId],
  );

  const filteredAreas = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter((a) => a.name.toLowerCase().includes(q));
  }, [areas, query]);

  useEffect(() => {
    setQuery('');
    setHighlightedIndex(0);
    setOpen(false);
  }, [cityName, disabled]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || disabled) return;
    searchInputRef.current?.focus();
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleGlobalKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleGlobalKey);
    };
  }, [open, disabled]);

  const handleSelect = (area: Area) => {
    onSelect(area);
    setQuery('');
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleListKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (filteredAreas.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredAreas.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredAreas.length) % filteredAreas.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredAreas[highlightedIndex];
      if (target) handleSelect(target);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full space-y-1.5">
      <label htmlFor={triggerId} className="block text-[13px] sm:text-sm font-bold text-ink">
        {label}
      </label>

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open && !disabled}
        aria-controls={listboxId}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`w-full min-h-[48px] px-3.5 py-2.5 border rounded-input flex items-center justify-between gap-2 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 ${
          disabled
            ? 'bg-cream border-border text-muted opacity-75 cursor-not-allowed'
            : open
              ? 'bg-surface border-primary cursor-pointer'
              : 'bg-surface border-border hover:border-muted cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin
            className={`w-4 h-4 shrink-0 ${disabled ? 'text-muted' : 'text-primary'}`}
            aria-hidden="true"
          />
          <span
            className={`truncate text-sm sm:text-base ${
              selectedArea && !disabled ? 'text-ink font-medium' : 'text-muted'
            }`}
          >
            {selectedArea && !disabled ? selectedArea.name : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-muted shrink-0 transition-transform duration-200 ease-out ${
            open && !disabled ? 'rotate-180 text-primary' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={cityName ? `${cityName} delivery areas` : 'Delivery areas'}
          aria-activedescendant={
            filteredAreas[highlightedIndex]
              ? `${listboxId}-opt-${filteredAreas[highlightedIndex].id}`
              : undefined
          }
          onKeyDown={handleListKeyDown}
          className={`absolute z-30 w-full bg-surface border border-border rounded-card shadow-card-hover overflow-hidden ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <div className="p-2 border-b border-border bg-cream">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-muted absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Filter ${cityName || ''} areas...`.trim()}
                aria-label="Filter areas"
                className="w-full min-h-[44px] pl-9 pr-3 py-1.5 text-sm bg-surface border border-border rounded-input text-body placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <ul className="max-h-48 overflow-y-auto py-1">
            {filteredAreas.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted">
                No matching areas found{cityName ? ` in ${cityName}` : ''}.
              </li>
            ) : (
              filteredAreas.map((area, idx) => {
                const isSelected = area.id === selectedAreaId;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={area.id}>
                    <button
                      id={`${listboxId}-opt-${area.id}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(area)}
                      className={`w-full min-h-[48px] px-4 py-2.5 text-left flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary-soft text-primary font-bold'
                          : isHighlighted
                            ? 'bg-cream text-ink'
                            : 'text-body hover:bg-cream hover:text-ink'
                      }`}
                    >
                      <span>{area.name}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
