import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Phone,
  Users,
  UtensilsCrossed,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Container, buttonVariants } from '@/components/ui';
import { useDocumentTitle, useOnlineStatus } from '@/hooks';
import {
  APP_CONFIG,
  submitReservationRequest,
  validateReservationForm,
  type ReservationFieldErrors,
  type ReservationFormValues,
  type SubmittedReservationSummary,
} from '@/services';
import { cn, getIstDateKey } from '@/utils';

const INITIAL_RESERVATION_VALUES = (todayKey: string): ReservationFormValues => ({
  customerName: '',
  phone: '',
  reservationDate: todayKey,
  reservationTime: '19:30',
  guestCount: '2',
  specialRequest: '',
});

/**
 * Customer-facing Table Reservation page wired to Supabase `reservations` (status = 'pending').
 */
export function ReservationsPage() {
  useDocumentTitle('Book a Table');
  const isOnline = useOnlineStatus();

  const [todayIstKey] = useState(() => getIstDateKey());
  const [values, setValues] = useState<ReservationFormValues>(() =>
    INITIAL_RESERVATION_VALUES(todayIstKey),
  );
  const [errors, setErrors] = useState<ReservationFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedReservationSummary | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const guestRef = useRef<HTMLInputElement>(null);

  const updateField = <K extends keyof ReservationFormValues>(
    field: K,
    value: ReservationFormValues[K],
  ) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (submitError) setSubmitError(null);
    if (errors[field]) {
      const revalidated = validateReservationForm(next, todayIstKey);
      setErrors((prev) => ({ ...prev, [field]: revalidated[field] }));
    }
  };

  const handleFieldBlur = (field: keyof ReservationFormValues) => {
    const fieldErrors = validateReservationForm(values, todayIstKey);
    setErrors((prev) => ({ ...prev, [field]: fieldErrors[field] }));
  };

  const focusFirstInvalidField = (fieldErrors: ReservationFieldErrors) => {
    if (fieldErrors.customerName) {
      nameRef.current?.focus();
    } else if (fieldErrors.phone) {
      phoneRef.current?.focus();
    } else if (fieldErrors.reservationDate) {
      dateRef.current?.focus();
    } else if (fieldErrors.reservationTime) {
      timeRef.current?.focus();
    } else if (fieldErrors.guestCount) {
      guestRef.current?.focus();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (!isOnline) {
      setSubmitError(
        'Internet connection required to submit a table reservation. Please reconnect and try again.',
      );
      return;
    }

    setSubmitError(null);
    const validationErrors = validateReservationForm(values, todayIstKey);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidField(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const summary = await submitReservationRequest(values);
      setSubmitted(summary);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit reservation request. Please try calling us directly.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    setSubmitted(null);
    setErrors({});
    setSubmitError(null);
    setValues(INITIAL_RESERVATION_VALUES(todayIstKey));
  };

  return (
    <section className="min-h-[75dvh] bg-surface-light py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="border-b border-[var(--color-border-subtle)] pb-6">
            <p className="text-xs font-bold tracking-[0.16em] text-brand-orange uppercase">
              Table Reservations
            </p>
            <h1 className="mt-1 font-display text-4xl font-bold text-brand-dark sm:text-5xl">
              Book a Table
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted sm:text-base">
              Reserve your dining table at {APP_CONFIG.brandName}, {APP_CONFIG.address.full}.
              Requests are submitted as pending and confirmed by our team.
            </p>
          </div>

          {submitted ? (
            <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-6 shadow-[var(--shadow-card)] sm:p-10">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 uppercase">
                    Pending Confirmation
                  </span>
                  <h2 className="mt-2 font-display text-3xl font-bold text-brand-dark">
                    Reservation Request Received
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Thank you, {submitted.customerName}. Your request has been recorded as{' '}
                    <strong>pending</strong>. Our staff will confirm availability shortly on{' '}
                    <strong>{submitted.phone}</strong>.
                  </p>
                </div>
              </div>

              <dl className="mt-6 grid gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold text-ink-muted uppercase">Date</dt>
                  <dd className="mt-1 font-bold text-brand-dark">{submitted.reservationDate}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted uppercase">Time</dt>
                  <dd className="mt-1 font-bold text-brand-dark">{submitted.reservationTime}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted uppercase">Guests</dt>
                  <dd className="mt-1 font-bold text-brand-dark">{submitted.guestCount}</dd>
                </div>
                {submitted.specialRequest && (
                  <div className="sm:col-span-3">
                    <dt className="text-xs font-semibold text-ink-muted uppercase">
                      Special Request
                    </dt>
                    <dd className="mt-1 text-brand-dark">{submitted.specialRequest}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/menu" className={buttonVariants({ variant: 'primary', size: 'md' })}>
                  Explore Menu
                </Link>
                <Button variant="outline" size="md" onClick={handleBookAnother}>
                  Submit Another Request
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <form
                noValidate
                onSubmit={handleSubmit}
                aria-labelledby="reservation-form-heading"
                className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8 lg:col-span-8"
              >
                <h2
                  id="reservation-form-heading"
                  className="font-display text-3xl font-bold text-brand-dark"
                >
                  Reservation Request Details
                </h2>

                {!isOnline && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
                  >
                    <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      You are offline. Submitting a reservation requires an active internet
                      connection.
                    </span>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="res-name"
                      className="block text-sm font-semibold text-brand-dark"
                    >
                      Guest Name <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={nameRef}
                      id="res-name"
                      name="customerName"
                      type="text"
                      required
                      autoComplete="name"
                      value={values.customerName}
                      onChange={(e) => updateField('customerName', e.target.value)}
                      onBlur={() => handleFieldBlur('customerName')}
                      aria-invalid={Boolean(errors.customerName) || undefined}
                      aria-describedby={errors.customerName ? 'res-name-error' : undefined}
                      placeholder="Your full name"
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:bg-white focus:outline-none',
                        errors.customerName
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.customerName && (
                      <p
                        id="res-name-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.customerName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="res-phone"
                      className="block text-sm font-semibold text-brand-dark"
                    >
                      Mobile Number <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={phoneRef}
                      id="res-phone"
                      name="phone"
                      type="tel"
                      required
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={14}
                      value={values.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      onBlur={() => handleFieldBlur('phone')}
                      aria-invalid={Boolean(errors.phone) || undefined}
                      aria-describedby={errors.phone ? 'res-phone-error' : 'res-phone-help'}
                      placeholder="10-digit mobile (e.g. 9876543210)"
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:bg-white focus:outline-none',
                        errors.phone
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.phone ? (
                      <p
                        id="res-phone-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.phone}
                      </p>
                    ) : (
                      <p id="res-phone-help" className="mt-1.5 text-xs text-ink-muted">
                        Valid 10-digit Indian mobile number.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="res-date"
                      className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark"
                    >
                      <CalendarDays className="size-4 text-brand-orange" aria-hidden="true" />
                      <span>
                        Date <span className="text-red-600" aria-hidden="true">*</span>
                      </span>
                    </label>
                    <input
                      ref={dateRef}
                      id="res-date"
                      name="reservationDate"
                      type="date"
                      required
                      min={todayIstKey}
                      value={values.reservationDate}
                      onChange={(e) => updateField('reservationDate', e.target.value)}
                      onBlur={() => handleFieldBlur('reservationDate')}
                      aria-invalid={Boolean(errors.reservationDate) || undefined}
                      aria-describedby={errors.reservationDate ? 'res-date-error' : undefined}
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:bg-white focus:outline-none',
                        errors.reservationDate
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.reservationDate && (
                      <p
                        id="res-date-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.reservationDate}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="res-time"
                      className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark"
                    >
                      <Clock className="size-4 text-brand-orange" aria-hidden="true" />
                      <span>
                        Time <span className="text-red-600" aria-hidden="true">*</span>
                      </span>
                    </label>
                    <input
                      ref={timeRef}
                      id="res-time"
                      name="reservationTime"
                      type="time"
                      required
                      value={values.reservationTime}
                      onChange={(e) => updateField('reservationTime', e.target.value)}
                      onBlur={() => handleFieldBlur('reservationTime')}
                      aria-invalid={Boolean(errors.reservationTime) || undefined}
                      aria-describedby={errors.reservationTime ? 'res-time-error' : undefined}
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:bg-white focus:outline-none',
                        errors.reservationTime
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.reservationTime && (
                      <p
                        id="res-time-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.reservationTime}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="res-guests"
                      className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark"
                    >
                      <Users className="size-4 text-brand-orange" aria-hidden="true" />
                      <span>
                        Guests <span className="text-red-600" aria-hidden="true">*</span>
                      </span>
                    </label>
                    <input
                      ref={guestRef}
                      id="res-guests"
                      name="guestCount"
                      type="number"
                      inputMode="numeric"
                      required
                      min={1}
                      max={100}
                      value={values.guestCount}
                      onChange={(e) => updateField('guestCount', e.target.value)}
                      onBlur={() => handleFieldBlur('guestCount')}
                      aria-invalid={Boolean(errors.guestCount) || undefined}
                      aria-describedby={errors.guestCount ? 'res-guests-error' : undefined}
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:bg-white focus:outline-none',
                        errors.guestCount
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.guestCount && (
                      <p
                        id="res-guests-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.guestCount}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="res-notes"
                    className="block text-sm font-semibold text-brand-dark"
                  >
                    Special Request <span className="font-normal text-ink-muted">(Optional)</span>
                  </label>
                  <textarea
                    id="res-notes"
                    name="specialRequest"
                    rows={3}
                    maxLength={500}
                    value={values.specialRequest}
                    onChange={(e) => updateField('specialRequest', e.target.value)}
                    onBlur={() => handleFieldBlur('specialRequest')}
                    aria-invalid={Boolean(errors.specialRequest) || undefined}
                    aria-describedby={errors.specialRequest ? 'res-notes-error' : undefined}
                    placeholder="Window table, family gathering, high chair, etc."
                    className="mt-1.5 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none"
                  />
                  {errors.specialRequest && (
                    <p
                      id="res-notes-error"
                      role="alert"
                      className="mt-1.5 text-xs font-semibold text-red-600"
                    >
                      {errors.specialRequest}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={submitting || !isOnline}
                  isLoading={submitting}
                >
                  {isOnline ? 'Request Table Reservation' : 'Internet Required to Reserve'}
                </Button>
              </form>

              <aside className="space-y-4 rounded-[var(--radius-card)] bg-brand-dark p-6 text-white shadow-[var(--shadow-card)] lg:col-span-4">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold">
                  <UtensilsCrossed className="size-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl font-bold text-white">Dining Info</h2>
                <p className="text-sm leading-relaxed text-white/75">
                  Pure vegetarian dining at {APP_CONFIG.brandName}. Group bookings and birthday
                  gatherings are welcome.
                </p>
                <div className="border-t border-white/10 pt-4 text-sm">
                  <p className="text-xs font-bold tracking-wider text-brand-gold uppercase">
                    Direct Reservation Desk
                  </p>
                  <a
                    href={APP_CONFIG.contact.phoneHref}
                    className="mt-1.5 inline-flex items-center gap-2 font-semibold text-white hover:text-brand-gold"
                  >
                    <Phone className="size-4 text-brand-gold" aria-hidden="true" />
                    <span>{APP_CONFIG.contact.phoneDisplay}</span>
                  </a>
                </div>
              </aside>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
