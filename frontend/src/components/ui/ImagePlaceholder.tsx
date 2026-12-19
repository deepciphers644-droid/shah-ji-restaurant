import { Image as ImageIcon } from 'lucide-react';

export type ImageRatio = '4/3' | '16/9' | '1/1' | '3/4';

interface ImagePlaceholderProps {
  ratio?: ImageRatio;
  label: string;
  className?: string;
}

const RATIO_CLASSES: Record<ImageRatio, string> = {
  '4/3': 'aspect-[4/3]',
  '16/9': 'aspect-[16/9]',
  '1/1': 'aspect-square',
  '3/4': 'aspect-[3/4]',
};

export function ImagePlaceholder({
  ratio = '4/3',
  label,
  className = '',
}: ImagePlaceholderProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`w-full ${RATIO_CLASSES[ratio]} bg-placeholder-pattern border border-border rounded-card flex flex-col items-center justify-center p-4 text-center select-none overflow-hidden ${className}`}
    >
      <div className="bg-surface/90 border border-border rounded-input px-3 py-2 flex flex-col items-center gap-1.5 shadow-card">
        <ImageIcon className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium text-body leading-snug max-w-[20ch]">
          {label}
        </span>
      </div>
    </div>
  );
}
