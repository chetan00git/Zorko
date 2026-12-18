import { Link } from 'react-router-dom';
import { Container, buttonVariants } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';

/**
 * Fallback 404 route view.
 */
export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <section className="py-16 sm:py-24">
      <Container className="text-center">
        <p className="text-sm font-bold tracking-widest text-brand-orange uppercase">404</p>
        <h1 className="mt-2 font-display text-4xl font-bold text-brand-dark sm:text-5xl">
          Page Not Found
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-ink-muted sm:text-base">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6">
          <Link to="/" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            Return Home
          </Link>
        </div>
      </Container>
    </section>
  );
}
