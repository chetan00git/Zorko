import type { OpeningHoursSchedule } from './admin';

export interface CartItemInput {
  id: string;
  menuItemId?: string;
  variantId?: string;
  variantName?: string;
  addonIds?: string[];
  addonNames?: string[];
  name: string;
  category: string;
  price: number;
  image: string;
  imageAlt: string;
  imageFit?: 'cover' | 'contain';
}

export interface CartItem extends CartItemInput {
  quantity: number;
}

export type OrderType = 'dine-in' | 'takeaway' | 'delivery';

export type ServerOrderType = 'dine_in' | 'takeaway' | 'home_delivery';

export interface CheckoutFormValues {
  customerName: string;
  mobileNumber: string;
  orderType: OrderType;
  tableQrToken?: string;
  tableIdentifier: string;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  orderNote: string;
}

export type CheckoutFieldErrors = Partial<Record<keyof CheckoutFormValues | 'cart', string>>;

export interface ConfirmedOrderItem {
  menuItemId: string | null;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitPriceSnapshot: number;
  quantity: number;
  lineTotal: number;
}

export interface ConfirmedOrder {
  orderId: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  orderType: ServerOrderType;
  tableId: string | null;
  tableName: string | null;
  customerName: string;
  customerPhone: string | null;
  deliveryAddress: string | null;
  landmark: string | null;
  deliveryInstructions: string | null;
  orderNote: string | null;
  subtotal: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  createdAt: string;
  items: ConfirmedOrderItem[];
}

export interface PublicRestaurantSettings {
  restaurantName: string;
  phone: string;
  address: string;
  deliveryEnabled: boolean;
  takeawayEnabled: boolean;
  dineInEnabled: boolean;
  deliveryCharge: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  taxLabel: string;
  openingHours?: OpeningHoursSchedule;
}
