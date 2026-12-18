import { Link } from 'react-router-dom';
import { Container, buttonVariants } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';

/**
 * Placeholder route for celebration packages and event enquiries.
 */
export function EventsPage() {
  useDocumentTitle('Parties & Events');

  return (
    <section className="py-14 sm:py-20">
      <Container>
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-surface-light p-8 sm:p-10">
          <h1 className="font-display text-4xl font-bold text-brand-dark">Parties &amp; Events</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted sm:text-base">
            Birthday, kitty party, and celebration package enquiries will be built in a later phase.
          </p>
          <div className="mt-6">
            <Link to="/" className={buttonVariants({ variant: 'dark', size: 'sm' })}>
              Back to Home
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
