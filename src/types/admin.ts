export type UserRole = 'customer' | 'admin' | 'manager' | 'kitchen_staff' | 'waiter';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded' | 'failed';

export type ReservationStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';

export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface DayOpeningHours {
  open: string;
  close: string;
  closed: boolean;
}

export type OpeningHoursSchedule = Record<DayOfWeek, DayOpeningHours>;

export interface UserProfile {
  id: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMenuVariant {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface AdminAddon {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isAvailable: boolean;
}

export interface AdminMenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isVegetarian: boolean;
  isAvailable: boolean;
  isActive: boolean;
  displayOrder: number;
  variants: AdminMenuVariant[];
  addonIds: string[];
}

export interface AdminOrderItem {
  id: string;
  orderId: string;
  menuItemId: string | null;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitPriceSnapshot: number;
  quantity: number;
  lineTotal: number;
}

export interface AdminOrderStatusHistory {
  id: string;
  orderId: string;
  oldStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedBy: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  orderType: 'dine_in' | 'takeaway' | 'home_delivery';
  tableId: string | null;
  deliveryAddress: string | null;
  landmark: string | null;
  deliveryInstructions: string | null;
  orderNote: string | null;
  subtotal: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  items: AdminOrderItem[];
}

export interface AdminRestaurantTable {
  id: string;
  tableNumber: number;
  tableName: string;
  qrToken: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReservation {
  id: string;
  customerId: string | null;
  customerName: string;
  phone: string;
  reservationDate: string;
  reservationTime: string;
  guestCount: number;
  specialRequest: string | null;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRestaurantSettings {
  id: string;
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
  openingHours: OpeningHoursSchedule;
  updatedAt: string;
}

export interface AdminStorageImage {
  name: string;
  path: string;
  publicUrl: string;
  sizeBytes: number | null;
  createdAt: string | null;
}

export interface RawScannedMenuVariant {
  name: string;
  price: number | null;
  uncertain: boolean;
}

export interface RawScannedMenuDish {
  categoryName: string;
  name: string;
  description: string;
  variants: RawScannedMenuVariant[];
  warnings: string[];
  needsReview: boolean;
  sourcePageIndex: number;
}

export interface ScanMenuPageResult {
  pageIndex: number;
  rawText: string;
  detectedCategories: string[];
  items: RawScannedMenuDish[];
  pageWarnings: string[];
}

export interface ScannedMenuVariantDraft {
  clientId: string;
  name: string;
  priceInput: string;
  uncertain: boolean;
}

export interface ScannedMenuDishDraft {
  clientId: string;
  selected: boolean;
  categoryName: string;
  name: string;
  description: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  variants: ScannedMenuVariantDraft[];
  ocrWarnings: string[];
  sourcePageIndex: number;
}

export interface ApprovedMenuImportItem {
  categoryName: string;
  name: string;
  description: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  variants: Array<{
    name: string;
    price: number;
  }>;
}

export interface ImportScannedMenuResult {
  importedCount: number;
  skippedDuplicatesCount: number;
  createdCategoriesCount: number;
  reusedCategoriesCount: number;
  importedItems: Array<{ id: string; name: string; categoryName: string }>;
  skippedItems: Array<{ name: string; categoryName: string; reason: string }>;
}
