export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo ... 6 = Sábado

export interface OpeningHour {
  id: string;
  dayOfWeek: DayOfWeek;
  openTime: string; // "11:00"
  closeTime: string; // "14:30" or "01:00" (next day if < openTime)
  isClosed?: boolean;
}

export interface SpecialClosure {
  id: string;
  date: string; // "YYYY-MM-DD" in America/Asuncion
  reason: string;
  isFullDay: boolean;
  openTime?: string;
  closeTime?: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DeliveryZone {
  id: string;
  restaurantId: string;
  name: string;
  feeGs: number; // integer guaraníes
  minOrderGs: number; // integer guaraníes
  estimatedMinutesMin: number;
  estimatedMinutesMax: number;
  polygon: LatLng[]; // ordered polygon vertices
  isActive: boolean;
  color?: string;
}

export interface BankTransferInfo {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  alias: string;
  documentId: string; // CI or RUC
}

export interface DeliveryPerKmConfig {
  baseFeeGs: number; // integer guaraníes
  perKmFeeGs: number; // integer guaraníes per km (straight line * 1.3)
  maxRadiusKm: number; // maximum delivery radius in km
  minOrderGs: number; // integer guaraníes
}

export interface AcceptedPayments {
  cash: boolean;
  transfer: boolean;
  pos: boolean;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  shortName: string; // <= 12 chars for PWA manifest
  description: string;
  primaryColor: string;
  logoEmoji: string;
  logoUrl?: string;
  coverUrl?: string;
  city: string;
  address: string;
  location: LatLng;
  whatsapp: string; // digits like "0981000111"
  instagram?: string;
  minOrderGs: number;
  estimatedTimeMin: number;
  estimatedTimeMax: number;
  isPaused: boolean;
  pausedUntil?: string; // ISO string for 30-min timed pause
  pausedMessage?: string;
  openingHours: OpeningHour[];
  specialClosures: SpecialClosure[];
  deliveryPricingMode: 'zones' | 'per_km';
  deliveryZones: DeliveryZone[];
  deliveryPerKmConfig: DeliveryPerKmConfig;
  freeDeliveryAboveGs?: number; // integer guaraníes; 0 or undefined = disabled
  acceptedPayments: AcceptedPayments;
  bankTransferInfo: BankTransferInfo;
  autoAcceptOrders: boolean;
  allowScheduling: boolean;
  defaultEtaMinutes: 20 | 30 | 45 | 60;
  tableCount: number;
  customDomain?: string;
  loyaltyEnabled?: boolean;
  loyaltyStampsRequired: number;
  loyaltyRewardLabel: string;
  loyaltyRewardProductId?: string;
  commissionComparePercent?: number;
  createdAt: string; // ISO string
}

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  availableFrom?: string; // e.g. "06:00" in America/Asuncion
  availableTo?: string; // e.g. "11:00" in America/Asuncion
}

export interface Option {
  id: string;
  name: string;
  priceGs: number; // integer guaraníes
  isAvailable: boolean;
  maxQuantity?: number; // when group.allowQuantity is true
}

export type OptionGroupPricingMode = 'sum' | 'highest_option' | 'average_option';

export interface OptionGroup {
  id: string;
  restaurantId?: string;
  isReusable?: boolean;
  name: string;
  description?: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  allowQuantity?: boolean; // lets customer choose qty per option (e.g. 2x Extra queso)
  pricingMode?: OptionGroupPricingMode; // 'highest_option' or 'average_option' for mitad y mitad
  options: Option[];
}

export type ProductTag = 'Picante' | 'Vegetariano' | 'Nuevo';

export interface Product {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  priceGs: number; // integer guaraníes (base regular price)
  promoPriceGs?: number; // integer guaraníes (if present & < priceGs, shown as active price with priceGs crossed out)
  promoEndsAt?: string; // "YYYY-MM-DD" inclusive end date in America/Asuncion
  sku?: string;
  tags?: ProductTag[];
  prepTimeMinutes?: number;
  emoji: string; // provisional image representation
  imageThumbUrl?: string; // 300px WebP URL (never base64)
  imageFullUrl?: string; // 800px WebP URL (never base64)
  isSoldOut: boolean; // indefinite until reactivated
  soldOutUntilDate?: string; // "YYYY-MM-DD" in America/Asuncion for "Agotado hoy" (auto-resets next day)
  isActive: boolean;
  isUpsellCandidate?: boolean;
  optionGroups: OptionGroup[];
  optionGroupIds?: string[]; // references to reusable OptionGroups in store
  sortOrder: number;
}

export interface CustomerAddress {
  id: string;
  label: string;
  street: string;
  number: string;
  neighborhood: string;
  reference: string;
  lat: number;
  lng: number;
}

export interface Customer {
  id: string;
  restaurantId: string;
  name: string;
  phone: string; // normalized 10 digits "0981XXXXXX"
  savedAddresses: CustomerAddress[];
  loyaltyStamps: number;
  marketingOptIn: boolean;
  notes?: string;
  tags?: string[];
  totalOrders: number;
  totalSpentGs: number;
  lastOrderAt?: string;
  createdAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'on_the_way'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export type FulfillmentType = 'delivery' | 'pickup' | 'dine_in';

export type PaymentMethod = 'cash' | 'transfer' | 'pos';

export type PaymentVerificationStatus = 'pending' | 'verified' | 'not_received';

export type OrderSource = 'link' | 'table_qr' | 'manual';

export interface OrderEditLog {
  id: string;
  timestamp: string;
  actor: string;
  summary: string;
}

export interface OrderItemOption {
  optionGroupId: string;
  optionGroupName: string;
  optionId: string;
  name: string;
  priceGs: number;
  quantity: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  name_snapshot: string;
  unit_price: number; // integer guaraníes (product base/promo price at purchase time)
  options: OrderItemOption[];
  options_unit_total: number; // integer guaraníes (computed per unit, respecting highest_option when applicable)
  quantity: number;
  line_total: number; // (unit_price + options_unit_total) * quantity
  note?: string;
  emoji?: string;
}

export interface OrderStatusHistory {
  id: string;
  status: OrderStatus;
  timestamp: string; // ISO string
  reason?: string;
  actor?: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  restaurantSlug: string;
  orderNumber: string; // e.g. "#0147"
  trackingToken: string; // random unguessable token for /pedido/:token
  customerId: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  orderSource?: OrderSource;
  tableNumber?: string;
  deliveryAddress?: {
    street: string;
    number: string;
    neighborhood: string;
    reference: string;
    lat: number;
    lng: number;
    zoneId: string;
    zoneName: string;
  };
  scheduledFor?: string; // ISO string or null for ASAP
  isScheduled: boolean;
  paymentMethod: PaymentMethod;
  paymentVerificationStatus?: PaymentVerificationStatus;
  cashPayWithGs?: number;
  cashChangeGs?: number;
  transferReceiptUrl?: string; // object/remote URL only, never base64
  invoiceRuc?: string;
  invoiceBusinessName?: string;
  marketingOptIn: boolean;
  items: OrderItem[];
  subtotalGs: number;
  discountGs: number;
  couponCode?: string;
  autoPromoDiscountGs?: number;
  autoPromoNames?: string[];
  loyaltyRewardApplied?: boolean;
  loyaltyRewardDiscountGs?: number;
  loyaltyRewardProductName?: string;
  deliveryFeeGs: number;
  totalGs: number;
  status: OrderStatus;
  statusHistory: OrderStatusHistory[];
  editHistory?: OrderEditLog[];
  rejectionReason?: string;
  cancellationReason?: string;
  driverId?: string;
  estimatedDeliveryTime: string; // ISO string
  acceptedEtaMinutes?: number;
  isManualOrder?: boolean;
  rating?: number; // 1..5
  ratingComment?: string;
  createdAt: string;
  updatedAt: string;
}

export type PanelUserRole = 'owner' | 'manager' | 'cashier' | 'kitchen';

export interface PanelUser {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: PanelUserRole;
}

export interface PrinterSettings {
  paperWidth: '58mm' | '80mm';
  autoPrintOnAccept: boolean;
}

export type CouponType = 'percent' | 'fixed' | 'free_delivery';

export interface Coupon {
  id: string;
  restaurantId: string;
  code: string;
  type: CouponType;
  value: number; // e.g. 10 for 10%, 5000 for Gs. 5.000, 0 for free_delivery
  minOrderGs: number;
  firstOrderOnly: boolean;
  maxUsesPerCustomer: number;
  maxTotalUses?: number;
  currentUses: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export type AutoPromoType = '2x1' | 'percent_off' | 'fixed_off';

export interface AutoPromo {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  type: AutoPromoType;
  value: number; // percent or fixed Gs. (ignored for 2x1)
  daysOfWeek: DayOfWeek[];
  startTime: string; // "18:00"
  endTime: string; // "20:00"
  appliesTo: 'all' | 'category' | 'products';
  categoryId?: string;
  productIds?: string[];
  isActive: boolean;
}

export interface Driver {
  id: string;
  restaurantId: string;
  name: string;
  phone: string;
  isActive: boolean;
}

export type SubscriptionStatus =
  | 'trial_pending'
  | 'trial'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'cancelled';

export type BillingCycle = 'monthly' | 'annual';

export interface Subscription {
  id: string;
  restaurantId: string;
  planName: string; // "Tembiú · Todo incluido"
  billingCycle: BillingCycle;
  base_price_gs: number; // 350000 monthly or 3500000 annual
  price_gs: number; // effective monthly/period price (250000 for first 20 launch offer)
  extra_branches: number; // +150000/month each
  is_launch_offer?: boolean; // occupies one of the 20 launch offer slots
  launch_price_until?: string; // ISO string (12 months from signup for first 20 restaurants)
  discount_percent?: number; // optional admin-applied percentage discount (0..100)
  discount_fixed_gs?: number; // optional admin-applied fixed discount in guaraníes
  discount_note?: string;
  status: SubscriptionStatus;
  signup_at: string;
  trial_started_at?: string;
  trial_ends_at?: string;
  current_period_start?: string;
  current_period_end?: string;
  past_due_since?: string; // 5-day grace period before suspended
  grace_period_days: number; // 5
  cancelled_at?: string;
}

export interface Invoice {
  id: string;
  subscriptionId: string;
  restaurantId: string;
  amountGs: number;
  status: 'paid' | 'pending' | 'pending_review' | 'overdue' | 'void';
  periodLabel: string;
  dueDate: string;
  paidAt?: string;
  receiptUrl?: string; // object/local URL only, never base64
  paymentNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

// Platform Super Admin types
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin';
}

export interface PlatformPricing {
  monthlyPriceGs: number; // default 350000
  annualPriceGs: number; // default 3500000
  extraBranchMonthlyGs: number; // default 150000
  launchMonthlyPriceGs: number; // default 250000
  launchMaxRestaurants: number; // default 20
  launchDurationMonths: number; // default 12
  updatedAt: string;
  updatedBy?: string;
}

export type AnnouncementType = 'feature' | 'info' | 'warning';

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
}

export type AuditActionType =
  | 'impersonate_restaurant'
  | 'extend_trial'
  | 'apply_discount'
  | 'suspend_restaurant'
  | 'reactivate_restaurant'
  | 'verify_invoice_payment'
  | 'record_manual_payment'
  | 'reject_invoice_receipt'
  | 'update_pricing'
  | 'create_announcement'
  | 'toggle_announcement'
  | 'delete_announcement';

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO string
  actorEmail: string;
  actorName: string;
  action: AuditActionType;
  targetType: 'restaurant' | 'subscription' | 'invoice' | 'pricing' | 'announcement';
  targetId: string;
  targetName: string;
  details: string;
}

export interface ImpersonationSession {
  adminEmail: string;
  adminName: string;
  restaurantId: string;
  restaurantName: string;
  startedAt: string;
}

// Client cart types
export interface CartSelectedOption {
  optionGroupId: string;
  optionId: string;
  quantity: number;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  quantity: number;
  selectedOptions: CartSelectedOption[];
  note: string;
}

export interface RestaurantCart {
  items: CartItem[];
  couponCode: string;
  fulfillmentType: FulfillmentType;
}
