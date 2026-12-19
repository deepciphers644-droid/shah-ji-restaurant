import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { IMAGE_MANIFEST } from '../../data/imageManifest';

export type PlaceholderStyle = 'shimmer' | 'cream-blur' | 'none';

interface OptimizedImageProps {
  src: string;
  alt: string;
  sizes: string;
  eager?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
  placeholderStyle?: PlaceholderStyle;
  className?: string;
  imgClassName?: string;
  ariaHidden?: boolean;
  onError?: () => void;
  onLoad?: () => void;
}

export function OptimizedImage({
  src,
  alt,
  sizes,
  eager = false,
  fetchPriority,
  width,
  height,
  placeholderStyle = 'cream-blur',
  className = '',
  imgClassName = 'w-full h-full object-cover object-center',
  ariaHidden = false,
  onError,
  onLoad,
}: OptimizedImageProps) {
  const meta = IMAGE_MANIFEST[src];
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  const resolvedWidth = width ?? meta?.width;
  const resolvedHeight = height ?? meta?.height;
  const fallbackSrc = meta?.fallback ?? src;
  const webpSrcSet = meta?.srcSet;
  const blurDataUrl = meta?.blurDataUrl ?? '';

  // Reset loaded state when src changes, or mark immediately loaded if already in browser cache
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const handleLoad = useCallback(() => {
    setLoaded(true);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    setLoaded(true);
    onError?.();
  }, [onError]);

  const showPlaceholder = placeholderStyle !== 'none' && !loaded;

  const blurBackgroundStyle: CSSProperties | undefined =
    placeholderStyle !== 'none' && blurDataUrl
      ? {
          backgroundImage: `url("${blurDataUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : undefined;

  const hasPositionClass = /\b(absolute|fixed|sticky|static)\b/.test(className);
  const positionClass = hasPositionClass ? '' : 'relative';

  return (
    <span
      className={`${positionClass} block overflow-hidden ${
        placeholderStyle === 'none' ? '' : 'bg-cream'
      } ${className}`.trim()}
    >
      {/* Soft cream / blurred LQIP or grey shimmer behind image until loaded */}
      {showPlaceholder && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            placeholderStyle === 'shimmer' ? 'skeleton-shimmer' : 'bg-cream'
          }`}
          style={blurBackgroundStyle}
        >
          {blurDataUrl && (
            <span className="absolute inset-0 backdrop-blur-[10px] bg-cream/25" />
          )}
          {placeholderStyle === 'shimmer' && (
            <span className="absolute inset-0 skeleton-shimmer opacity-65" />
          )}
        </span>
      )}

      <picture className="block w-full h-full">
        {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
        <img
          ref={imgRef}
          src={fallbackSrc}
          alt={alt}
          width={resolvedWidth}
          height={resolvedHeight}
          loading={eager ? 'eager' : 'lazy'}
          decoding={eager ? 'sync' : 'async'}
          fetchPriority={fetchPriority ?? (eager ? 'high' : 'auto')}
          referrerPolicy="no-referrer"
          aria-hidden={ariaHidden || undefined}
          onLoad={handleLoad}
          onError={handleError}
          className={`${imgClassName} transition-opacity duration-200 ease-out ${
            loaded || placeholderStyle === 'none' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </picture>
    </span>
  );
}
