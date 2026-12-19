import { Card } from '../components/ui';

interface PlaceholderPageProps {
  title: string;
  subtitle?: string;
}

export function PlaceholderPage({ title, subtitle }: PlaceholderPageProps) {
  return (
    <section className="max-w-2xl mx-auto">
      <Card className="p-8 space-y-3">
        <p className="text-xs font-medium text-muted">Sha G Storefront</p>
        <h1 className="font-display text-ink">{title}</h1>
        <p className="text-base text-body">Coming in a later step</p>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </Card>
    </section>
  );
}
