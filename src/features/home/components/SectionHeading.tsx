import { cn } from '@/utils';

export interface SectionHeadingProps {
  headingId?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * Shared decorative section header pairing Dancing Script titles with Open Sans subtitles.
 */
export function SectionHeading({
  headingId,
  eyebrow,
  title,
  subtitle,
  align = 'center',
  tone = 'light',
  className,
}: SectionHeadingProps) {
  const isCentered = align === 'center';
  const isDark = tone === 'dark';

  return (
    <div className={cn(isCentered ? 'mx-auto max-w-2xl text-center' : 'text-left', className)}>
      {eyebrow && (
        <p
          className={cn(
            'text-xs font-bold tracking-[0.16em] uppercase',
            isDark ? 'text-brand-gold' : 'text-brand-orange',
          )}
        >
          {eyebrow}
        </p>
      )}
      <h2
        id={headingId}
        className={cn(
          'mt-1.5 font-display text-4xl leading-tight font-bold sm:text-[2.75rem]',
          isDark ? 'text-white' : 'text-brand-dark',
        )}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={cn(
            'mt-2.5 text-sm leading-relaxed sm:text-base',
            isCentered && 'mx-auto max-w-xl',
            isDark ? 'text-[var(--color-text-on-dark-muted)]' : 'text-ink-muted',
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
