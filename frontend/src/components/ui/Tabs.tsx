export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel = 'Tabs',
  className = '',
}: TabsProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1.5 p-1 bg-surface border border-border rounded-pill overflow-x-auto max-w-full ${className}`}
    >
      {items.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`min-h-[44px] px-5 py-2 rounded-pill text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer inline-flex items-center gap-2 ${
              isActive
                ? 'bg-primary text-on-primary shadow-card'
                : 'bg-transparent text-body hover:text-ink hover:bg-cream'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`text-xs tabular-nums ${
                  isActive ? 'text-on-primary/90' : 'text-muted'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
