import { CheckCircle2, Clock, MapPin, Phone, ShoppingBag, User, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';
import type { ConfirmedOrder, ServerOrderType } from '@/types';
import { formatCurrency } from '@/utils';

const ORDER_TYPE_LABELS: Record<ServerOrderType, string> = {
  dine_in: 'Dine-in',
  takeaway: 'Takeaway',
  home_delivery: 'Home Delivery',
};

export interface OrderConfirmationViewProps {
  order: ConfirmedOrder;
}

/**
 * Displays confirmed order details returned by the `create-order` Edge Function.
 */
export function OrderConfirmationView({ order }: OrderConfirmationViewProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)]">
        {/* Header */}
        <div className="bg-brand-dark px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="flex size-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400"
                aria-hidden="true"
              >
                <CheckCircle2 className="size-6" />
              </span>
              <div>
                <p className="text-xs font-semibold tracking-wider text-brand-gold uppercase">
                  Order Confirmed
                </p>
                <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
                  Thank You for Your Order
                </h1>
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-left sm:text-right">
              <span className="block text-[11px] font-semibold tracking-wider text-[var(--color-text-on-dark-muted)] uppercase">
                Order Reference
              </span>
              <span className="font-mono text-sm font-bold text-brand-gold">
                {order.orderNumber}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold capitalize">
              <Clock className="size-3.5 text-brand-gold" aria-hidden="true" />
              <span>Status: {order.status.replace(/_/g, ' ')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold capitalize">
              <span>Payment: {order.paymentStatus}</span>
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-6 p-6 sm:p-8">
          {/* Customer & Fulfillment Details */}
          <div className="grid gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-4 sm:grid-cols-2 sm:p-5">
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 font-bold text-brand-dark">
                <User className="size-4 text-brand-orange" aria-hidden="true" />
                <span>{order.customerName}</span>
              </p>
              <p className="flex items-center gap-2 text-ink-muted">
                <Phone className="size-4 text-brand-orange" aria-hidden="true" />
                <span>
                  {order.customerPhone ? `+91 ${order.customerPhone}` : 'Mobile not provided'}
                </span>
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 font-bold text-brand-dark">
                <Utensils className="size-4 text-brand-orange" aria-hidden="true" />
                <span>Order Type: {ORDER_TYPE_LABELS[order.orderType]}</span>
              </p>

              {order.orderType === 'dine_in' && order.tableName && (
                <p className="text-ink-muted">
                  Dining Table: <strong className="text-brand-dark">{order.tableName}</strong>
                </p>
              )}

              {order.orderType === 'takeaway' && (
                <p className="text-ink-muted">Counter pickup — House of Flavours, Nahan.</p>
              )}

              {order.orderType === 'home_delivery' && order.deliveryAddress && (
                <div className="flex items-start gap-2 text-ink-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden="true" />
                  <div>
                    <p className="text-brand-dark">{order.deliveryAddress}</p>
                    {order.landmark && <p className="text-xs">Landmark: {order.landmark}</p>}
                    {order.deliveryInstructions && (
                      <p className="text-xs">Instructions: {order.deliveryInstructions}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {order.orderNote && (
              <div className="border-t border-[var(--color-border-subtle)] pt-3 text-sm sm:col-span-2">
                <span className="font-semibold text-brand-dark">Order Note: </span>
                <span className="text-ink-muted">{order.orderNote}</span>
              </div>
            )}
          </div>

          {/* Line Item Snapshots */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-brand-dark uppercase">
              Ordered Items ({order.items.reduce((sum, i) => sum + i.quantity, 0)})
            </h2>
            <ul className="mt-3 divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)]">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.itemNameSnapshot}-${idx}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-dark">
                      {item.itemNameSnapshot}{' '}
                      <span className="text-xs font-normal text-ink-muted">
                        &times; {item.quantity}
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">
                      {item.variantNameSnapshot ? `${item.variantNameSnapshot} · ` : ''}
                      {formatCurrency(item.unitPriceSnapshot)} each
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-brand-dark">
                    {formatCurrency(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Authoritative Server Totals */}
          <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Items Subtotal</span>
              <span className="font-semibold text-brand-dark">
                {formatCurrency(order.subtotal)}
              </span>
            </div>

            {order.orderType === 'home_delivery' && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Delivery Charge</span>
                <span className="font-semibold text-brand-dark">
                  {formatCurrency(order.deliveryCharge)}
                </span>
              </div>
            )}

            {order.taxAmount > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Tax</span>
                <span className="font-semibold text-brand-dark">
                  {formatCurrency(order.taxAmount)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-3 text-base font-bold text-brand-dark">
              <span>Total Amount</span>
              <span className="text-lg text-brand-orange">{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/menu" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
              <span>Return to Menu</span>
            </Link>
            <Link to="/" className={buttonVariants({ variant: 'outline', size: 'md' })}>
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
