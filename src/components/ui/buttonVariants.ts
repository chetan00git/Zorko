import type { ButtonSize, ButtonVariant } from '@/types';
import { cn } from '@/utils';

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-wide transition-all duration-200 ease-out cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold disabled:pointer-events-none disabled:opacity-55 active:scale-[0.98]';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-gold text-brand-dark hover:bg-brand-gold-hover shadow-sm hover:shadow-md',
  secondary:
    'bg-brand-orange text-white hover:bg-brand-orange-hover shadow-sm hover:shadow-md',
  dark:
    'bg-brand-dark text-white hover:bg-brand-dark-elevated shadow-sm',
  outline:
    'border-2 border-brand-dark text-brand-dark bg-transparent hover:bg-brand-dark hover:text-white',
  'outline-light':
    'border-2 border-white text-white bg-transparent hover:bg-white hover:text-brand-dark',
  ghost:
    'bg-transparent text-brand-dark hover:bg-surface-light',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-4 py-1.5 text-sm',
  md: 'min-h-11 px-7 py-2.5 text-[15px]',
  lg: 'min-h-12 px-8 py-3 text-base',
};

/**
 * Computes consistent button classes for both `<Button>` and styled `<Link>` CTAs.
 */
export function buttonVariants({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}): string {
  return cn(
    BASE_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth && 'w-full',
    className,
  );
}
