interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  as?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeading({
  title,
  subtitle,
  as: Tag = 'h2',
  align = 'left',
  className = '',
}: SectionHeadingProps) {
  const isCentered = align === 'center';

  return (
    <div className={`space-y-2 ${isCentered ? 'text-center' : 'text-left'} ${className}`}>
      <div className={`inline-flex flex-col ${isCentered ? 'items-center' : 'items-start'}`}>
        <Tag className="font-display text-ink tracking-tight">{title}</Tag>
        <span
          aria-hidden="true"
          className="mt-1.5 block h-1 w-12 rounded-pill bg-primary"
        />
      </div>
      {subtitle && (
        <p className={`text-sm sm:text-base text-muted max-w-2xl ${isCentered ? 'mx-auto' : ''}`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
