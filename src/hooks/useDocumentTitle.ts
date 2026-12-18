import { useEffect } from 'react';
import { APP_CONFIG } from '@/services';

/**
 * Updates the browser document title on route navigation for accessibility and tab clarity.
 */
export function useDocumentTitle(pageTitle?: string): void {
  useEffect(() => {
    document.title = pageTitle
      ? `${pageTitle} | ${APP_CONFIG.brandName}`
      : APP_CONFIG.brandName;
  }, [pageTitle]);
}
