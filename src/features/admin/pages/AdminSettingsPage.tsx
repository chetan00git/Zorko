import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminErrorBanner, AdminLoadingState } from '@/features/admin/components/AdminFeedback';
import {
  DEFAULT_OPENING_HOURS,
  fetchAdminSettings,
  saveAdminSettings,
} from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import { APP_CONFIG } from '@/services';
import type { DayOfWeek, OpeningHoursSchedule } from '@/types';

const DAYS_ORDERED: readonly DayOfWeek[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

/**
 * Restaurant operational settings editor: identity, order types, delivery charge,
 * tax settings, and daily opening hours.
 */
export function AdminSettingsPage() {
  useDocumentTitle('Restaurant Settings');

  const [existingId, setExistingId] = useState<string | undefined>(undefined);
  const [restaurantName, setRestaurantName] = useState<string>(APP_CONFIG.brandName);
  const [phone, setPhone] = useState<string>(APP_CONFIG.contact.phoneDisplay);
  const [address, setAddress] = useState<string>(APP_CONFIG.address.full);
  const [dineInEnabled, setDineInEnabled] = useState(true);
  const [takeawayEnabled, setTakeawayEnabled] = useState(true);
  const [deliveryEnabled, setDeliveryEnabled] = useState(false);
  const [deliveryCharge, setDeliveryCharge] = useState('0');
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRatePercent, setTaxRatePercent] = useState('0');
  const [taxLabel, setTaxLabel] = useState('GST');
  const [openingHours, setOpeningHours] = useState<OpeningHoursSchedule>(DEFAULT_OPENING_HOURS);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const fetchSettingsData = useCallback(async () => {
    try {
      const settings = await fetchAdminSettings();
      if (settings) {
        setExistingId(settings.id);
        setRestaurantName(settings.restaurantName);
        setPhone(settings.phone);
        setAddress(settings.address);
        setDineInEnabled(settings.dineInEnabled);
        setTakeawayEnabled(settings.takeawayEnabled);
        setDeliveryEnabled(settings.deliveryEnabled);
        setDeliveryCharge(String(settings.deliveryCharge));
        setTaxEnabled(settings.taxEnabled);
        setTaxRatePercent(String(settings.taxRatePercent));
        setTaxLabel(settings.taxLabel);
        setOpeningHours(settings.openingHours);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurant settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSettings = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchSettingsData();
  }, [fetchSettingsData]);

  useEffect(() => {
    let cancelled = false;
    fetchAdminSettings()
      .then((settings) => {
        if (cancelled) return;
        if (settings) {
          setExistingId(settings.id);
          setRestaurantName(settings.restaurantName);
          setPhone(settings.phone);
          setAddress(settings.address);
          setDineInEnabled(settings.dineInEnabled);
          setTakeawayEnabled(settings.takeawayEnabled);
          setDeliveryEnabled(settings.deliveryEnabled);
          setDeliveryCharge(String(settings.deliveryCharge));
          setTaxEnabled(settings.taxEnabled);
          setTaxRatePercent(String(settings.taxRatePercent));
          setTaxLabel(settings.taxLabel);
          setOpeningHours(settings.openingHours);
        }
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load restaurant settings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateDayHours = (
    day: DayOfWeek,
    patch: Partial<OpeningHoursSchedule[DayOfWeek]>,
  ) => {
    setOpeningHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], ...patch },
    }));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const numericDelivery = Number(deliveryCharge);
    const numericTax = Number(taxRatePercent);

    if (!Number.isFinite(numericDelivery) || numericDelivery < 0) {
      setError('Delivery charge must be a non-negative number.');
      return;
    }
    if (!Number.isFinite(numericTax) || numericTax < 0 || numericTax > 100) {
      setError('Tax rate must be between 0 and 100%.');
      return;
    }

    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const saved = await saveAdminSettings(
        {
          restaurantName,
          phone,
          address,
          dineInEnabled,
          takeawayEnabled,
          deliveryEnabled,
          deliveryCharge: Math.round(numericDelivery * 100) / 100,
          taxEnabled,
          taxRatePercent: Math.round(numericTax * 100) / 100,
          taxLabel,
          openingHours,
        },
        existingId,
      );
      setExistingId(saved.id);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save restaurant settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
          Restaurant Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure active order modes, delivery charges, tax calculation, and opening hours.
        </p>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadSettings()} />}

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Restaurant settings saved.</span>
        </div>
      )}

      {loading ? (
        <AdminLoadingState label="Loading settings..." />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* General Info & Order Types */}
            <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs sm:p-6">
              <h2 className="text-base font-bold text-brand-dark">Restaurant Details</h2>

              <div>
                <label
                  htmlFor="set-name"
                  className="block text-xs font-semibold text-brand-dark"
                >
                  Restaurant Name *
                </label>
                <input
                  id="set-name"
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                />
              </div>

              <div>
                <label
                  htmlFor="set-phone"
                  className="block text-xs font-semibold text-brand-dark"
                >
                  Contact Phone *
                </label>
                <input
                  id="set-phone"
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                />
              </div>

              <div>
                <label
                  htmlFor="set-address"
                  className="block text-xs font-semibold text-brand-dark"
                >
                  Address *
                </label>
                <textarea
                  id="set-address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                />
              </div>

              <fieldset className="space-y-2 border-t border-[var(--color-border-subtle)] pt-4">
                <legend className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Enabled Order Types
                </legend>
                <div className="flex flex-wrap gap-4 text-sm font-semibold text-brand-dark">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={dineInEnabled}
                      onChange={(e) => setDineInEnabled(e.target.checked)}
                      className="accent-[var(--hof-orange)]"
                    />
                    <span>Dine-in</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={takeawayEnabled}
                      onChange={(e) => setTakeawayEnabled(e.target.checked)}
                      className="accent-[var(--hof-orange)]"
                    />
                    <span>Takeaway</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={deliveryEnabled}
                      onChange={(e) => setDeliveryEnabled(e.target.checked)}
                      className="accent-[var(--hof-orange)]"
                    />
                    <span>Home Delivery</span>
                  </label>
                </div>
              </fieldset>
            </div>

            {/* Delivery & Tax */}
            <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs sm:p-6">
              <h2 className="text-base font-bold text-brand-dark">Charges &amp; Tax</h2>

              <div>
                <label
                  htmlFor="set-delivery-charge"
                  className="block text-xs font-semibold text-brand-dark"
                >
                  Home Delivery Charge (₹)
                </label>
                <input
                  id="set-delivery-charge"
                  type="number"
                  step="0.01"
                  min={0}
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                />
              </div>

              <div className="border-t border-[var(--color-border-subtle)] pt-4">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-brand-dark">
                  <input
                    type="checkbox"
                    checked={taxEnabled}
                    onChange={(e) => setTaxEnabled(e.target.checked)}
                    className="accent-[var(--hof-orange)]"
                  />
                  <span>Enable Order Tax</span>
                </label>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="set-tax-label"
                      className="block text-xs font-semibold text-brand-dark"
                    >
                      Tax Label
                    </label>
                    <input
                      id="set-tax-label"
                      type="text"
                      value={taxLabel}
                      onChange={(e) => setTaxLabel(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="set-tax-rate"
                      className="block text-xs font-semibold text-brand-dark"
                    >
                      Tax Rate (%)
                    </label>
                    <input
                      id="set-tax-rate"
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      value={taxRatePercent}
                      onChange={(e) => setTaxRatePercent(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Opening Hours */}
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs sm:p-6">
            <h2 className="text-base font-bold text-brand-dark">Opening Hours</h2>
            <div className="mt-4 divide-y divide-[var(--color-border-subtle)]">
              {DAYS_ORDERED.map((day) => {
                const entry = openingHours[day];
                return (
                  <div
                    key={day}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="w-28 font-semibold capitalize text-brand-dark">{day}</span>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <input
                          type="checkbox"
                          checked={entry.closed}
                          onChange={(e) =>
                            updateDayHours(day, { closed: e.target.checked })
                          }
                          className="accent-red-600"
                        />
                        <span>Closed</span>
                      </label>

                      {!entry.closed && (
                        <div className="flex items-center gap-2 text-xs">
                          <input
                            type="time"
                            aria-label={`${day} opening time`}
                            value={entry.open}
                            onChange={(e) => updateDayHours(day, { open: e.target.value })}
                            className="rounded-lg border border-[var(--color-border-strong)] px-2.5 py-1.5 text-brand-dark"
                          />
                          <span className="text-ink-muted">to</span>
                          <input
                            type="time"
                            aria-label={`${day} closing time`}
                            value={entry.close}
                            onChange={(e) => updateDayHours(day, { close: e.target.value })}
                            className="rounded-lg border border-[var(--color-border-strong)] px-2.5 py-1.5 text-brand-dark"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={saving}
              leftIcon={<Save className="size-4" />}
            >
              {saving ? 'Saving Settings...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
