import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  QrCode,
  ShoppingBag,
  Store,
  Truck,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Container, buttonVariants } from '@/components/ui';
import {
  CartEmptyState,
  CartOrderSummary,
  OrderConfirmationView,
  buildCheckoutAttemptFingerprint,
  clearCheckoutIdempotencyKey,
  clearQrTableToken,
  getOrCreateCheckoutIdempotencyKey,
  loadQrError,
  loadQrTableSession,
  subscribeQrTableToken,
  useCart,
  validateCheckoutForm,
  verifyAndSyncQrTableToken,
} from '@/features/cart';
import { useDocumentTitle, useOnlineStatus } from '@/hooks';
import { fetchPublicRestaurantSettings, submitOrder } from '@/services';
import type {
  CheckoutFieldErrors,
  CheckoutFormValues,
  ConfirmedOrder,
  OrderType,
  PublicRestaurantSettings,
} from '@/types';
import { cn, formatCurrency } from '@/utils';

const INITIAL_VALUES: CheckoutFormValues = {
  customerName: '',
  mobileNumber: '',
  orderType: 'delivery',
  tableIdentifier: '',
  deliveryAddress: '',
  landmark: '',
  deliveryInstructions: '',
  orderNote: '',
};

const ORDER_TYPES: ReadonlyArray<{
  value: OrderType;
  label: string;
  description: string;
  icon: typeof Utensils;
}> = [
  {
    value: 'delivery',
    label: 'Home Delivery',
    description: 'Deliver to your address',
    icon: Truck,
  },
  {
    value: 'takeaway',
    label: 'Takeaway',
    description: 'Pick up at counter',
    icon: Store,
  },
  {
    value: 'dine-in',
    label: 'Dine In',
    description: 'Enjoy at your table',
    icon: Utensils,
  },
];

/**
 * Mobile-friendly Checkout page connected to the `create-order` Supabase Edge Function.
 */
export function CheckoutPage() {
  useDocumentTitle('Checkout');
  const isOnline = useOnlineStatus();
  const { items, totalItemCount, subtotal, clearCart } = useCart();

  const qrSession = useSyncExternalStore(
    subscribeQrTableToken,
    loadQrTableSession,
    () => null,
  );
  const qrError = useSyncExternalStore(subscribeQrTableToken, loadQrError, () => null);
  const [qrCheckResult, setQrCheckResult] = useState<{
    token: string;
    outcome: 'valid' | 'invalid' | 'error';
  } | null>(null);
  const [manualOrderType, setManualOrderType] = useState<OrderType | null>(null);
  const [values, setValues] = useState<CheckoutFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof CheckoutFormValues, boolean>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const [restaurantSettings, setRestaurantSettings] =
    useState<PublicRestaurantSettings | null>(null);

  const isSubmittingRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);

  const currentQrToken = qrSession?.token ?? null;
  const isQrVerifying =
    Boolean(currentQrToken) && qrCheckResult?.token !== currentQrToken;
  const isQrVerifiedValid = Boolean(
    qrSession &&
      qrSession.verified &&
      qrCheckResult?.token === qrSession.token &&
      qrCheckResult.outcome === 'valid',
  );

  const isOrderTypeDisabled = (type: OrderType): boolean => {
    if (!restaurantSettings) return false;
    if (type === 'dine-in') return !restaurantSettings.dineInEnabled;
    if (type === 'takeaway') return !restaurantSettings.takeawayEnabled;
    return !restaurantSettings.deliveryEnabled;
  };

  const resolvedOrderType: OrderType = (() => {
    if (manualOrderType && !isOrderTypeDisabled(manualOrderType)) {
      return manualOrderType;
    }
    if (isQrVerifiedValid && !isOrderTypeDisabled('dine-in')) {
      return 'dine-in';
    }
    if (!isOrderTypeDisabled('delivery')) return 'delivery';
    if (!isOrderTypeDisabled('takeaway')) return 'takeaway';
    if (!isOrderTypeDisabled('dine-in')) return 'dine-in';
    return 'delivery';
  })();

  const dineInBlocked =
    resolvedOrderType === 'dine-in' && (!isQrVerifiedValid || isQrVerifying);

  useEffect(() => {
    let cancelled = false;
    fetchPublicRestaurantSettings()
      .then((settings) => {
        if (!cancelled && settings) {
          setRestaurantSettings(settings);
        }
      })
      .catch(() => {
        // Keep defaults if settings fetch fails temporarily
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!currentQrToken) return;
    let cancelled = false;
    verifyAndSyncQrTableToken(currentQrToken)
      .then((outcome) => {
        if (!cancelled) {
          setQrCheckResult({ token: currentQrToken, outcome });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrCheckResult({ token: currentQrToken, outcome: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentQrToken]);

  const hasNonServerItems = items.some((item) => !item.menuItemId || !item.variantId);

  const updateField = <K extends keyof CheckoutFormValues>(
    field: K,
    value: CheckoutFormValues[K],
  ) => {
    const nextValues = { ...values, orderType: resolvedOrderType, [field]: value };
    setValues(nextValues);
    if (submitError) setSubmitError(null);

    if (errors[field]) {
      const revalidated = validateCheckoutForm(nextValues, items.length);
      setErrors((prev) => ({ ...prev, [field]: revalidated[field] }));
    }
  };

  const handleFieldBlur = (field: keyof CheckoutFormValues) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const fieldErrors = validateCheckoutForm(
      { ...values, orderType: resolvedOrderType },
      items.length,
    );
    setErrors((prev) => ({ ...prev, [field]: fieldErrors[field] }));
  };

  const handleOrderTypeChange = (nextType: OrderType) => {
    setManualOrderType(nextType);
    const nextValues = { ...values, orderType: nextType };
    setValues(nextValues);
    setSubmitError(null);
    const revalidated = validateCheckoutForm(nextValues, items.length);
    setErrors((prev) => ({
      ...prev,
      mobileNumber: nextType === 'dine-in' ? revalidated.mobileNumber : prev.mobileNumber,
      tableIdentifier: undefined,
      deliveryAddress: undefined,
    }));
  };

  const focusFirstInvalidField = (validationErrors: CheckoutFieldErrors) => {
    if (validationErrors.customerName) {
      nameInputRef.current?.focus();
    } else if (validationErrors.mobileNumber) {
      mobileInputRef.current?.focus();
    } else if (validationErrors.deliveryAddress) {
      addressInputRef.current?.focus();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;

    if (!isOnline) {
      setSubmitError(
        'Internet connection required to verify live menu prices and place your order. Orders are not saved or queued offline.',
      );
      return;
    }

    if (resolvedOrderType === 'dine-in') {
      if (isQrVerifying) {
        setSubmitError('Please wait while we verify your table QR code with the server.');
        return;
      }
      if (!isQrVerifiedValid || !qrSession) {
        setSubmitError(
          qrError ??
            'A valid table QR code is required for Dine In orders. Please scan the QR code on your dining table.',
        );
        return;
      }
    }

    setSubmitError(null);

    const effectiveValues: CheckoutFormValues =
      resolvedOrderType === 'dine-in' && qrSession
        ? {
            ...values,
            orderType: resolvedOrderType,
            tableQrToken: qrSession.token,
            tableIdentifier: qrSession.tableNumber ? String(qrSession.tableNumber) : '',
          }
        : {
            ...values,
            orderType: resolvedOrderType,
            tableQrToken: '',
            tableIdentifier: '',
          };

    const validationErrors = validateCheckoutForm(effectiveValues, items.length);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setTouched({
        customerName: true,
        mobileNumber: true,
        tableIdentifier: true,
        deliveryAddress: true,
      });
      focusFirstInvalidField(validationErrors);
      return;
    }

    const attemptFingerprint = buildCheckoutAttemptFingerprint(
      items,
      effectiveValues.orderType,
      effectiveValues.tableQrToken,
    );
    const idempotencyKey = getOrCreateCheckoutIdempotencyKey(attemptFingerprint);

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const order = await submitOrder(effectiveValues, items, idempotencyKey);
      clearCheckoutIdempotencyKey();
      clearCart();
      setConfirmedOrder(order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to place your order. Please try again.';
      setSubmitError(message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <section className="min-h-[75dvh] bg-surface-light py-10 sm:py-14">
      <Container>
        {confirmedOrder ? (
          <OrderConfirmationView order={confirmedOrder} />
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-xl">
            <CartEmptyState
              title="Cannot checkout with an empty cart"
              description="Add at least one dish from our menu before filling out your checkout details."
            />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-6">
              <div>
                <p className="text-xs font-bold tracking-[0.16em] text-brand-orange uppercase">
                  Place Your Order
                </p>
                <h1 className="mt-1 font-display text-4xl font-bold text-brand-dark sm:text-5xl">
                  Checkout
                </h1>
              </div>

              <Link to="/cart" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                <span>Edit Cart</span>
              </Link>
            </div>

            {hasNonServerItems && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  Your cart contains local preview items that are not linked to live database menu
                  records. Visit the{' '}
                  <Link to="/menu" className="font-bold underline">
                    Menu page
                  </Link>{' '}
                  after database migrations are applied to add live menu items.
                </span>
              </div>
            )}

            <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Checkout Form */}
              <form
                noValidate
                aria-labelledby="checkout-form-heading"
                onSubmit={handleSubmit}
                className="space-y-6 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-8 lg:col-span-7"
              >
                <h2
                  id="checkout-form-heading"
                  className="font-display text-3xl font-bold text-brand-dark"
                >
                  Customer &amp; Order Details
                </h2>

                {!isOnline && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
                  >
                    <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      You are offline. Live menu availability, price verification, and order
                      placement require an active internet connection. Orders are never stored or
                      queued offline.
                    </span>
                  </div>
                )}

                {errors.cart && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                  >
                    {errors.cart}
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

                {/* Customer Info */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-sm font-semibold text-brand-dark"
                    >
                      Customer Name <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="checkout-name"
                      name="customerName"
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      value={values.customerName}
                      onChange={(e) => updateField('customerName', e.target.value)}
                      onBlur={() => handleFieldBlur('customerName')}
                      aria-invalid={Boolean(errors.customerName) || undefined}
                      aria-describedby={errors.customerName ? 'checkout-name-error' : undefined}
                      placeholder="Your full name"
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark transition-colors focus:bg-white focus:outline-none',
                        errors.customerName
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.customerName && (
                      <p
                        id="checkout-name-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.customerName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-mobile"
                      className="block text-sm font-semibold text-brand-dark"
                    >
                      Mobile Number{' '}
                      {resolvedOrderType === 'dine-in' ? (
                        <span className="text-xs font-normal text-ink-muted">(optional)</span>
                      ) : (
                        <span className="text-red-600" aria-hidden="true">
                          *
                        </span>
                      )}
                    </label>
                    <input
                      ref={mobileInputRef}
                      id="checkout-mobile"
                      name="mobileNumber"
                      type="tel"
                      required={resolvedOrderType !== 'dine-in'}
                      inputMode="numeric"
                      autoComplete="tel-national"
                      enterKeyHint="next"
                      maxLength={14}
                      value={values.mobileNumber}
                      onChange={(e) => updateField('mobileNumber', e.target.value)}
                      onBlur={() => handleFieldBlur('mobileNumber')}
                      aria-invalid={Boolean(errors.mobileNumber) || undefined}
                      aria-describedby={
                        errors.mobileNumber ? 'checkout-mobile-error' : 'checkout-mobile-help'
                      }
                      placeholder={
                        resolvedOrderType === 'dine-in'
                          ? 'Optional 10-digit mobile (for order updates)'
                          : '10-digit mobile (e.g. 9876543210)'
                      }
                      className={cn(
                        'mt-1.5 min-h-12 w-full rounded-xl border bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark transition-colors focus:bg-white focus:outline-none',
                        errors.mobileNumber
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                      )}
                    />
                    {errors.mobileNumber ? (
                      <p
                        id="checkout-mobile-error"
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {errors.mobileNumber}
                      </p>
                    ) : (
                      <p id="checkout-mobile-help" className="mt-1.5 text-xs text-ink-muted">
                        {resolvedOrderType === 'dine-in'
                          ? 'Optional for dine-in table orders (10 digits starting with 6–9 if entered).'
                          : 'Valid 10-digit Indian mobile number (starts with 6–9).'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Order Type Radio Selector */}
                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-brand-dark">
                    Select Order Type <span className="text-red-600" aria-hidden="true">*</span>
                  </legend>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {ORDER_TYPES.map(({ value, label, description, icon: Icon }) => {
                      const isSelected = resolvedOrderType === value;
                      const disabledOption = isOrderTypeDisabled(value);
                      const inputId = `order-type-${value}`;
                      return (
                        <label
                          key={value}
                          htmlFor={inputId}
                          className={cn(
                            'flex min-h-12 items-start gap-3 rounded-xl border-2 p-3.5 transition-all',
                            disabledOption
                              ? 'cursor-not-allowed border-[var(--color-border-subtle)] bg-surface-light/60 opacity-60'
                              : isSelected
                                ? 'cursor-pointer border-brand-orange bg-brand-gold-soft/60 shadow-2xs'
                                : 'cursor-pointer border-[var(--color-border-subtle)] bg-white hover:border-[var(--color-border-strong)]',
                          )}
                        >
                          <input
                            id={inputId}
                            type="radio"
                            name="orderType"
                            value={value}
                            checked={isSelected}
                            disabled={disabledOption}
                            onChange={() => handleOrderTypeChange(value)}
                            className="mt-1 size-4 accent-[var(--hof-orange)]"
                          />
                          <div>
                            <span className="flex items-center gap-1.5 text-sm font-bold text-brand-dark">
                              <Icon className="size-4 text-brand-orange" aria-hidden="true" />
                              <span>{label}</span>
                            </span>
                            <span className="mt-0.5 block text-xs text-ink-muted">
                              {disabledOption ? 'Currently unavailable' : description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Conditional Fields: Dine-in (QR-Only) */}
                {resolvedOrderType === 'dine-in' && (
                  <div className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-4">
                    {isQrVerifying ? (
                      <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                        <Loader2 className="size-4 shrink-0 animate-spin text-amber-700" aria-hidden="true" />
                        <div>
                          <p className="font-bold">Verifying table QR code...</p>
                          <p className="mt-0.5 text-xs">
                            Waiting for server confirmation before allowing Dine In checkout.
                          </p>
                        </div>
                      </div>
                    ) : isQrVerifiedValid && qrSession ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="mt-0.5 size-4 shrink-0 text-emerald-700"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-bold text-emerald-900">
                              Table {qrSession.tableNumber} verified via QR scan (
                              {qrSession.tableName ?? `Table ${qrSession.tableNumber}`})
                            </p>
                            <p className="mt-0.5 text-xs text-emerald-800">
                              Your table is securely verified for this Dine In order.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            clearQrTableToken();
                            setQrCheckResult(null);
                            setValues((prev) => ({
                              ...prev,
                              tableQrToken: '',
                              tableIdentifier: '',
                            }));
                            setErrors((prev) => ({ ...prev, tableIdentifier: undefined }));
                          }}
                          className="cursor-pointer rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                        >
                          Clear QR Table
                        </button>
                      </div>
                    ) : (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                      >
                        <QrCode className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
                        <div>
                          <p className="font-bold">Table QR Code Required for Dine In</p>
                          <p className="mt-0.5 text-xs leading-relaxed">
                            {qrError ??
                              (qrCheckResult?.outcome === 'error'
                                ? 'Unable to verify your table QR code right now. Please refresh or scan again.'
                                : 'Manual table number entry is disabled for security. Please scan the QR code on your dining table to place a Dine In order, or select Home Delivery / Takeaway.')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Conditional Info: Takeaway */}
                {resolvedOrderType === 'takeaway' && (
                  <div className="rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-4 text-sm text-brand-dark">
                    <p className="font-semibold">Takeaway Counter Pickup</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      No delivery address required. You can collect your freshly packed order from
                      House of Flavours, Near Delhi Gate, Nahan.
                    </p>
                  </div>
                )}

                {/* Conditional Fields: Home Delivery */}
                {resolvedOrderType === 'delivery' && (
                  <div className="space-y-4 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-4">
                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="block text-sm font-semibold text-brand-dark"
                      >
                        Full Delivery Address{' '}
                        <span className="text-red-600" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <textarea
                        ref={addressInputRef}
                        id="checkout-address"
                        name="deliveryAddress"
                        rows={3}
                        required
                        autoComplete="street-address"
                        value={values.deliveryAddress}
                        onChange={(e) => updateField('deliveryAddress', e.target.value)}
                        onBlur={() => handleFieldBlur('deliveryAddress')}
                        aria-invalid={Boolean(errors.deliveryAddress) || undefined}
                        aria-describedby={
                          errors.deliveryAddress ? 'checkout-address-error' : undefined
                        }
                        placeholder="House / Flat no., street, area, Nahan"
                        className={cn(
                          'mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-brand-dark focus:outline-none',
                          errors.deliveryAddress
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[var(--color-border-strong)] focus:border-brand-gold',
                        )}
                      />
                      {errors.deliveryAddress && (
                        <p
                          id="checkout-address-error"
                          role="alert"
                          className="mt-1.5 text-xs font-semibold text-red-600"
                        >
                          {errors.deliveryAddress}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="checkout-landmark"
                          className="block text-sm font-semibold text-brand-dark"
                        >
                          Landmark <span className="text-xs font-normal text-ink-muted">(optional)</span>
                        </label>
                        <input
                          id="checkout-landmark"
                          name="landmark"
                          type="text"
                          value={values.landmark}
                          onChange={(e) => updateField('landmark', e.target.value)}
                          placeholder="e.g. Near Delhi Gate"
                          className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3.5 py-2.5 text-base text-brand-dark focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-instructions"
                          className="block text-sm font-semibold text-brand-dark"
                        >
                          Delivery Instructions{' '}
                          <span className="text-xs font-normal text-ink-muted">(optional)</span>
                        </label>
                        <input
                          id="checkout-instructions"
                          name="deliveryInstructions"
                          type="text"
                          value={values.deliveryInstructions}
                          onChange={(e) => updateField('deliveryInstructions', e.target.value)}
                          placeholder="e.g. Call on arrival"
                          className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3.5 py-2.5 text-base text-brand-dark focus:border-brand-gold focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional Order Note (all order types) */}
                <div>
                  <label
                    htmlFor="checkout-note"
                    className="block text-sm font-semibold text-brand-dark"
                  >
                    Order Note{' '}
                    <span className="text-xs font-normal text-ink-muted">(optional)</span>
                  </label>
                  <textarea
                    id="checkout-note"
                    name="orderNote"
                    rows={2}
                    value={values.orderNote}
                    onChange={(e) => updateField('orderNote', e.target.value)}
                    placeholder="Spice preference, cutlery request, or special note..."
                    className="mt-1.5 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3.5 py-2.5 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none"
                  />
                </div>

                {Object.values(touched).some(Boolean) && Object.values(errors).some(Boolean) && (
                  <p role="status" className="text-xs font-medium text-red-600">
                    Please review the highlighted fields above before submitting.
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={
                    isSubmitting ||
                    !isOnline ||
                    dineInBlocked ||
                    isOrderTypeDisabled(resolvedOrderType)
                  }
                  isLoading={isSubmitting}
                  leftIcon={<ShoppingBag className="size-4" />}
                >
                  {!isOnline
                    ? 'Internet Required to Place Order'
                    : isOrderTypeDisabled(resolvedOrderType)
                      ? 'Selected Order Type Unavailable'
                      : resolvedOrderType === 'dine-in' && isQrVerifying
                        ? 'Verifying Table QR...'
                        : resolvedOrderType === 'dine-in' && !isQrVerifiedValid
                          ? 'Scan Table QR to Place Dine In Order'
                          : isSubmitting
                            ? 'Placing Order...'
                            : 'Place Order'}
                </Button>
              </form>

              {/* Right Column: Order Review Summary */}
              <aside
                aria-label="Checkout summary"
                className="rounded-[var(--radius-card)] bg-brand-dark p-6 text-white shadow-[var(--shadow-card)] sm:p-7 lg:sticky lg:top-24 lg:col-span-5"
              >
                <h2 className="font-display text-3xl font-bold text-brand-gold">Order Summary</h2>

                <ul className="mt-4 divide-y divide-white/10" role="list">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">{item.name}</p>
                        <p className="text-xs text-[var(--color-text-on-dark-muted)]">
                          {item.variantName ? `${item.variantName} · ` : ''}
                          Qty {item.quantity} &times; {formatCurrency(item.price)}
                        </p>
                      </div>
                      <span className="shrink-0 font-bold text-white">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 border-t border-white/15 pt-4">
                  <CartOrderSummary
                    totalItemCount={totalItemCount}
                    subtotal={subtotal}
                    orderType={resolvedOrderType}
                    restaurantSettings={restaurantSettings}
                    tone="dark"
                  />
                </div>
              </aside>
            </div>
          </>
        )}
      </Container>
    </section>
  );
}
