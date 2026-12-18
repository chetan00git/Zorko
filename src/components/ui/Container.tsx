import type { ElementType, ReactNode } from 'react';
import { cn } from '@/utils';

export interface ContainerProps {
  as?: ElementType;
  className?: string;
  children: ReactNode;
}

/**
 * Centered max-width container matching the 1140px editorial layout grid.
 */
export function Container({
  as: Component = 'div',
  className,
  children,
}: ContainerProps) {
  return (
    <Component className={cn('mx-auto w-full max-w-[71.25rem] px-4 sm:px-6', className)}>
      {children}
    </Component>
  );
}
