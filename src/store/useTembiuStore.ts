import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AdminUser,
  AuditLogEntry,
  AutoPromo,
  CartItem,
  Category,
  Coupon,
  Customer,
  Driver,
  FulfillmentType,
  ImpersonationSession,
  Invoice,
  OptionGroup,
  Order,
  PanelUser,
  PlatformAnnouncement,
  PlatformPricing,
  PrinterSettings,
  Product,
  Restaurant,
  RestaurantCart,
  Subscription,
  SubscriptionStatus,
} from '../types';
import { INITIAL_RESTAURANTS } from '../mock/restaurants';
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_REUSABLE_OPTION_GROUPS,
} from '../mock/menu';
import { INITIAL_COUPONS } from '../mock/coupons';
import { INITIAL_AUTO_PROMOS } from '../mock/autoPromos';
import { INITIAL_DRIVERS } from '../mock/drivers';
import { INITIAL_PANEL_USERS } from '../mock/panelUsers';
import { generateSeedData } from '../mock/seedHistory';
import { INITIAL_PLATFORM_PRICING, createInitialAdminData } from '../mock/adminSeed';

export const STORE_STORAGE_KEY = 'tembiu-store-v1';

const seed = generateSeedData();
const adminSeed = createInitialAdminData();

export interface TembiuStoreState {
  restaurants: Restaurant[];
  categories: Category[];
  products: Product[];
  reusableOptionGroups: OptionGroup[];
  coupons: Coupon[];
  autoPromos: AutoPromo[];
  drivers: Driver[];
  panelUsers: PanelUser[];
  customers: Customer[];
  orders: Order[];
  subscriptions: Subscription[];
  invoices: Invoice[];

  // Per-restaurant persisted cart
  cartsByRestaurant: Record<string, RestaurantCart>;

  // Customer session for "Mis pedidos" (normalized phone per restaurant or global)
  authenticatedCustomerPhone: string | null;

  // Tracks if user completed at least 1 order on a restaurant (triggers PWA install invite)
  completedOrderSlugs: Record<string, boolean>;
  dismissedPwaPromptSlugs: Record<string, boolean>;

  // Restaurant panel session & printer preferences
  panelUser: PanelUser | null;
  panelPasswords: Record<string, string>;
  printerSettings: PrinterSettings;
  acknowledgedOrderIds: Record<string, boolean>;

  // Platform Super Admin state (/admin)
  adminUser: AdminUser | null;
  impersonationSession: ImpersonationSession | null;
  platformPricing: PlatformPricing;
  announcements: PlatformAnnouncement[];
  dismissedAnnouncementIds: Record<string, boolean>;
  auditLogs: AuditLogEntry[];

  // Cart Actions
  addToCart: (restaurantId: string, item: CartItem) => void;
  updateCartItemQuantity: (restaurantId: string, cartItemId: string, quantity: number) => void;
  removeCartItem: (restaurantId: string, cartItemId: string) => void;
  clearCart: (restaurantId: string) => void;
  setCartCoupon: (restaurantId: string, couponCode: string) => void;
  setCartFulfillment: (restaurantId: string, fulfillmentType: FulfillmentType) => void;

  // Data Mutations (invoked by services)
  _insertOrder: (order: Order) => void;
  _updateOrder: (orderId: string, updater: (order: Order) => Order) => void;
  _upsertCustomer: (customer: Customer) => void;
  _updateCustomer: (customerId: string, patch: Partial<Customer>) => void;
  _incrementCouponUse: (couponId: string) => void;
  _addCoupon: (coupon: Coupon) => void;
  _updateCoupon: (couponId: string, patch: Partial<Coupon>) => void;
  _deleteCoupon: (couponId: string) => void;
  _addAutoPromo: (promo: AutoPromo) => void;
  _updateAutoPromo: (promoId: string, patch: Partial<AutoPromo>) => void;
  _deleteAutoPromo: (promoId: string) => void;
  _addSubscription: (subscription: Subscription) => void;
  _updateSubscription: (subscriptionId: string, patch: Partial<Subscription>) => void;
  _addInvoice: (invoice: Invoice) => void;
  _updateInvoice: (invoiceId: string, patch: Partial<Invoice>) => void;
  _addRestaurant: (restaurant: Restaurant) => void;
  _updateRestaurant: (restaurantId: string, patch: Partial<Restaurant>) => void;
  _addDriver: (driver: Driver) => void;
  _updateDriver: (driverId: string, patch: Partial<Driver>) => void;
  _deleteDriver: (driverId: string) => void;

  // Menu & Option Group Mutations
  _addCategory: (category: Category) => void;
  _updateCategory: (categoryId: string, patch: Partial<Category>) => void;
  _deleteCategory: (categoryId: string) => void;
  _reorderCategories: (restaurantId: string, orderedIds: string[]) => void;

  _addProduct: (product: Product) => void;
  _updateProduct: (productId: string, patch: Partial<Product>) => void;
  _deleteProduct: (productId: string) => void;
  _bulkUpdateProducts: (updater: (products: Product[]) => Product[]) => void;

  _addOptionGroup: (group: OptionGroup) => void;
  _updateOptionGroup: (groupId: string, patch: Partial<OptionGroup>) => void;
  _deleteOptionGroup: (groupId: string) => void;

  // Panel Users Mutations
  _addPanelUser: (user: PanelUser) => void;
  _updatePanelUser: (userId: string, patch: Partial<PanelUser>) => void;
  _deletePanelUser: (userId: string) => void;
  _setPanelPassword: (email: string, password: string) => void;

  // Session & PWA UI flags
  setAuthenticatedCustomerPhone: (phone: string | null) => void;
  markOrderCompletedForSlug: (slug: string) => void;
  dismissPwaPromptForSlug: (slug: string) => void;
  setPanelUser: (user: PanelUser | null) => void;
  setPrinterSettings: (patch: Partial<PrinterSettings>) => void;
  acknowledgeOrder: (orderId: string) => void;

  // Platform Super Admin mutations
  setAdminUser: (user: AdminUser | null) => void;
  setImpersonationSession: (session: ImpersonationSession | null) => void;
  _updatePlatformPricing: (patch: Partial<PlatformPricing>) => void;
  _addAnnouncement: (announcement: PlatformAnnouncement) => void;
  _updateAnnouncement: (id: string, patch: Partial<PlatformAnnouncement>) => void;
  _deleteAnnouncement: (id: string) => void;
  dismissAnnouncement: (id: string) => void;
  _appendAuditLog: (entry: AuditLogEntry) => void;

  // Debug / Testing utility
  setSubscriptionStatus: (restaurantId: string, status: SubscriptionStatus) => void;
  resetDemoData: () => void;
}

const DEFAULT_CART: RestaurantCart = {
  items: [],
  couponCode: '',
  fulfillmentType: 'delivery',
};

function backfillRestaurantDefaults(r: Partial<Restaurant>): Restaurant {
  const base = INITIAL_RESTAURANTS.find((ir) => ir.id === r.id) ?? INITIAL_RESTAURANTS[0];
  return {
    ...base,
    ...r,
    deliveryPricingMode: r.deliveryPricingMode ?? 'zones',
    deliveryPerKmConfig: r.deliveryPerKmConfig ?? base.deliveryPerKmConfig,
    acceptedPayments: r.acceptedPayments ?? { cash: true, transfer: true, pos: true },
    autoAcceptOrders: r.autoAcceptOrders ?? false,
    allowScheduling: r.allowScheduling ?? true,
    defaultEtaMinutes: r.defaultEtaMinutes ?? 30,
    tableCount: r.tableCount ?? base.tableCount ?? 10,
    loyaltyEnabled: r.loyaltyEnabled ?? true,
    loyaltyRewardProductId: r.loyaltyRewardProductId ?? base.loyaltyRewardProductId,
    commissionComparePercent: r.commissionComparePercent ?? 25,
  } as Restaurant;
}

export const useTembiuStore = create<TembiuStoreState>()(
  persist(
    (set) => ({
      restaurants: INITIAL_RESTAURANTS,
      categories: INITIAL_CATEGORIES,
      products: INITIAL_PRODUCTS,
      reusableOptionGroups: INITIAL_REUSABLE_OPTION_GROUPS,
      coupons: INITIAL_COUPONS,
      autoPromos: INITIAL_AUTO_PROMOS,
      drivers: INITIAL_DRIVERS,
      panelUsers: INITIAL_PANEL_USERS,
      customers: seed.customers,
      orders: seed.orders,
      subscriptions: seed.subscriptions,
      invoices: seed.invoices,

      cartsByRestaurant: {},
      authenticatedCustomerPhone: null,
      completedOrderSlugs: {},
      dismissedPwaPromptSlugs: {},
      panelUser: null,
      panelPasswords: {},
      printerSettings: {
        paperWidth: '80mm',
        autoPrintOnAccept: false,
      },
      acknowledgedOrderIds: {},

      adminUser: null,
      impersonationSession: null,
      platformPricing: INITIAL_PLATFORM_PRICING,
      announcements: adminSeed.announcements,
      dismissedAnnouncementIds: {},
      auditLogs: adminSeed.auditLogs,

      addToCart: (restaurantId, item) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId] ?? { ...DEFAULT_CART, items: [] };
          const optionSig = JSON.stringify(
            [...item.selectedOptions].sort((a, b) =>
              `${a.optionGroupId}:${a.optionId}`.localeCompare(`${b.optionGroupId}:${b.optionId}`)
            )
          );
          const existingIdx = current.items.findIndex((existing) => {
            const existingSig = JSON.stringify(
              [...existing.selectedOptions].sort((a, b) =>
                `${a.optionGroupId}:${a.optionId}`.localeCompare(`${b.optionGroupId}:${b.optionId}`)
              )
            );
            return (
              existing.productId === item.productId &&
              existingSig === optionSig &&
              (existing.note || '').trim() === (item.note || '').trim()
            );
          });

          const nextItems = [...current.items];
          if (existingIdx >= 0) {
            nextItems[existingIdx] = {
              ...nextItems[existingIdx],
              quantity: nextItems[existingIdx].quantity + item.quantity,
            };
          } else {
            nextItems.push(item);
          }

          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                items: nextItems,
              },
            },
          };
        }),

      updateCartItemQuantity: (restaurantId, cartItemId, quantity) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId];
          if (!current) return state;
          const nextItems =
            quantity <= 0
              ? current.items.filter((i) => i.cartItemId !== cartItemId)
              : current.items.map((i) =>
                  i.cartItemId === cartItemId ? { ...i, quantity: Math.round(quantity) } : i
                );
          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                items: nextItems,
              },
            },
          };
        }),

      removeCartItem: (restaurantId, cartItemId) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId];
          if (!current) return state;
          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                items: current.items.filter((i) => i.cartItemId !== cartItemId),
              },
            },
          };
        }),

      clearCart: (restaurantId) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId] ?? DEFAULT_CART;
          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                items: [],
                couponCode: '',
              },
            },
          };
        }),

      setCartCoupon: (restaurantId, couponCode) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId] ?? { ...DEFAULT_CART, items: [] };
          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                couponCode: couponCode.trim().toUpperCase(),
              },
            },
          };
        }),

      setCartFulfillment: (restaurantId, fulfillmentType) =>
        set((state) => {
          const current = state.cartsByRestaurant[restaurantId] ?? { ...DEFAULT_CART, items: [] };
          return {
            cartsByRestaurant: {
              ...state.cartsByRestaurant,
              [restaurantId]: {
                ...current,
                fulfillmentType,
              },
            },
          };
        }),

      _insertOrder: (order) =>
        set((state) => ({
          orders: [order, ...state.orders],
        })),

      _updateOrder: (orderId, updater) =>
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? updater(o) : o)),
        })),

      _upsertCustomer: (customer) =>
        set((state) => {
          const exists = state.customers.some((c) => c.id === customer.id);
          return {
            customers: exists
              ? state.customers.map((c) => (c.id === customer.id ? customer : c))
              : [customer, ...state.customers],
          };
        }),

      _updateCustomer: (customerId, patch) =>
        set((state) => ({
          customers: state.customers.map((c) =>
            c.id === customerId ? { ...c, ...patch } : c
          ),
        })),

      _incrementCouponUse: (couponId) =>
        set((state) => ({
          coupons: state.coupons.map((c) =>
            c.id === couponId ? { ...c, currentUses: c.currentUses + 1 } : c
          ),
        })),

      _addCoupon: (coupon) =>
        set((state) => ({
          coupons: [coupon, ...state.coupons],
        })),

      _updateCoupon: (couponId, patch) =>
        set((state) => ({
          coupons: state.coupons.map((c) =>
            c.id === couponId ? { ...c, ...patch } : c
          ),
        })),

      _deleteCoupon: (couponId) =>
        set((state) => ({
          coupons: state.coupons.filter((c) => c.id !== couponId),
        })),

      _addAutoPromo: (promo) =>
        set((state) => ({
          autoPromos: [promo, ...state.autoPromos],
        })),

      _updateAutoPromo: (promoId, patch) =>
        set((state) => ({
          autoPromos: state.autoPromos.map((p) =>
            p.id === promoId ? { ...p, ...patch } : p
          ),
        })),

      _deleteAutoPromo: (promoId) =>
        set((state) => ({
          autoPromos: state.autoPromos.filter((p) => p.id !== promoId),
        })),

      _addSubscription: (subscription) =>
        set((state) => ({
          subscriptions: [subscription, ...state.subscriptions],
        })),

      _updateSubscription: (subscriptionId, patch) =>
        set((state) => ({
          subscriptions: state.subscriptions.map((s) =>
            s.id === subscriptionId ? { ...s, ...patch } : s
          ),
        })),

      _addInvoice: (invoice) =>
        set((state) => ({
          invoices: [invoice, ...state.invoices],
        })),

      _updateInvoice: (invoiceId, patch) =>
        set((state) => ({
          invoices: state.invoices.map((inv) =>
            inv.id === invoiceId ? { ...inv, ...patch } : inv
          ),
        })),

      _addRestaurant: (restaurant) =>
        set((state) => ({
          restaurants: [restaurant, ...state.restaurants],
        })),

      _updateRestaurant: (restaurantId, patch) =>
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, ...patch } : r
          ),
        })),

      _addDriver: (driver) =>
        set((state) => ({
          drivers: [...state.drivers, driver],
        })),

      _updateDriver: (driverId, patch) =>
        set((state) => ({
          drivers: state.drivers.map((d) => (d.id === driverId ? { ...d, ...patch } : d)),
        })),

      _deleteDriver: (driverId) =>
        set((state) => ({
          drivers: state.drivers.filter((d) => d.id !== driverId),
        })),

      _addCategory: (category) =>
        set((state) => ({
          categories: [...state.categories, category],
        })),

      _updateCategory: (categoryId, patch) =>
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === categoryId ? { ...c, ...patch } : c
          ),
        })),

      _deleteCategory: (categoryId) =>
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== categoryId),
        })),

      _reorderCategories: (restaurantId, orderedIds) =>
        set((state) => {
          const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
          return {
            categories: state.categories.map((c) =>
              c.restaurantId === restaurantId && orderMap.has(c.id)
                ? { ...c, sortOrder: orderMap.get(c.id)! }
                : c
            ),
          };
        }),

      _addProduct: (product) =>
        set((state) => ({
          products: [...state.products, product],
        })),

      _updateProduct: (productId, patch) =>
        set((state) => ({
          products: state.products.map((p) => (p.id === productId ? { ...p, ...patch } : p)),
        })),

      _deleteProduct: (productId) =>
        set((state) => ({
          products: state.products.filter((p) => p.id !== productId),
        })),

      _bulkUpdateProducts: (updater) =>
        set((state) => ({
          products: updater(state.products),
        })),

      _addOptionGroup: (group) =>
        set((state) => ({
          reusableOptionGroups: [...state.reusableOptionGroups, group],
        })),

      _updateOptionGroup: (groupId, patch) =>
        set((state) => ({
          reusableOptionGroups: state.reusableOptionGroups.map((g) =>
            g.id === groupId ? { ...g, ...patch } : g
          ),
        })),

      _deleteOptionGroup: (groupId) =>
        set((state) => ({
          reusableOptionGroups: state.reusableOptionGroups.filter((g) => g.id !== groupId),
          products: state.products.map((p) => ({
            ...p,
            optionGroups: p.optionGroups.filter((g) => g.id !== groupId),
            optionGroupIds: p.optionGroupIds?.filter((id) => id !== groupId),
          })),
        })),

      _addPanelUser: (user) =>
        set((state) => ({
          panelUsers: [...state.panelUsers, user],
        })),

      _updatePanelUser: (userId, patch) =>
        set((state) => ({
          panelUsers: state.panelUsers.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
          panelUser:
            state.panelUser && state.panelUser.id === userId
              ? { ...state.panelUser, ...patch }
              : state.panelUser,
        })),

      _deletePanelUser: (userId) =>
        set((state) => ({
          panelUsers: state.panelUsers.filter((u) => u.id !== userId),
        })),

      _setPanelPassword: (email, password) =>
        set((state) => ({
          panelPasswords: {
            ...state.panelPasswords,
            [email.trim().toLowerCase()]: password,
          },
        })),

      setAuthenticatedCustomerPhone: (phone) => set({ authenticatedCustomerPhone: phone }),

      markOrderCompletedForSlug: (slug) =>
        set((state) => ({
          completedOrderSlugs: {
            ...state.completedOrderSlugs,
            [slug]: true,
          },
        })),

      dismissPwaPromptForSlug: (slug) =>
        set((state) => ({
          dismissedPwaPromptSlugs: {
            ...state.dismissedPwaPromptSlugs,
            [slug]: true,
          },
        })),

      setPanelUser: (user) => set({ panelUser: user }),

      setPrinterSettings: (patch) =>
        set((state) => ({
          printerSettings: {
            ...state.printerSettings,
            ...patch,
          },
        })),

      acknowledgeOrder: (orderId) =>
        set((state) => ({
          acknowledgedOrderIds: {
            ...state.acknowledgedOrderIds,
            [orderId]: true,
          },
        })),

      setAdminUser: (user) => set({ adminUser: user }),

      setImpersonationSession: (session) => set({ impersonationSession: session }),

      _updatePlatformPricing: (patch) =>
        set((state) => ({
          platformPricing: {
            ...state.platformPricing,
            ...patch,
          },
        })),

      _addAnnouncement: (announcement) =>
        set((state) => ({
          announcements: [announcement, ...state.announcements],
        })),

      _updateAnnouncement: (id, patch) =>
        set((state) => ({
          announcements: state.announcements.map((a) =>
            a.id === id ? { ...a, ...patch } : a
          ),
        })),

      _deleteAnnouncement: (id) =>
        set((state) => ({
          announcements: state.announcements.filter((a) => a.id !== id),
        })),

      dismissAnnouncement: (id) =>
        set((state) => ({
          dismissedAnnouncementIds: {
            ...state.dismissedAnnouncementIds,
            [id]: true,
          },
        })),

      _appendAuditLog: (entry) =>
        set((state) => ({
          auditLogs: [entry, ...state.auditLogs],
        })),

      setSubscriptionStatus: (restaurantId, status) =>
        set((state) => ({
          subscriptions: state.subscriptions.map((s) =>
            s.restaurantId === restaurantId ? { ...s, status } : s
          ),
        })),

      resetDemoData: () => {
        const fresh = generateSeedData();
        const freshAdmin = createInitialAdminData();
        set({
          restaurants: INITIAL_RESTAURANTS,
          categories: INITIAL_CATEGORIES,
          products: INITIAL_PRODUCTS,
          reusableOptionGroups: INITIAL_REUSABLE_OPTION_GROUPS,
          coupons: INITIAL_COUPONS,
          autoPromos: INITIAL_AUTO_PROMOS,
          drivers: INITIAL_DRIVERS,
          panelUsers: INITIAL_PANEL_USERS,
          customers: fresh.customers,
          orders: fresh.orders,
          subscriptions: fresh.subscriptions,
          invoices: fresh.invoices,
          platformPricing: INITIAL_PLATFORM_PRICING,
          announcements: freshAdmin.announcements,
          dismissedAnnouncementIds: {},
          auditLogs: freshAdmin.auditLogs,
          impersonationSession: null,
          cartsByRestaurant: {},
          authenticatedCustomerPhone: null,
          completedOrderSlugs: {},
          dismissedPwaPromptSlugs: {},
          panelPasswords: {},
        });
      },
    }),
    {
      name: STORE_STORAGE_KEY,
      version: 4,
      migrate: (persistedState: unknown, version: number) => {
        const s = (persistedState ?? {}) as Partial<TembiuStoreState>;
        const existingRestaurants = Array.isArray(s.restaurants)
          ? s.restaurants.map((r) => backfillRestaurantDefaults(r))
          : [];
        const existingRestIds = new Set(existingRestaurants.map((r) => r.id));
        const mergedRestaurants = [
          ...existingRestaurants,
          ...INITIAL_RESTAURANTS.filter((r) => !existingRestIds.has(r.id)),
        ];

        const existingCategories = Array.isArray(s.categories) ? s.categories : [];
        const existingCatIds = new Set(existingCategories.map((c) => c.id));
        const mergedCategories = [
          ...existingCategories,
          ...INITIAL_CATEGORIES.filter((c) => !existingCatIds.has(c.id)),
        ];

        const existingProducts = Array.isArray(s.products) ? s.products : [];
        const existingProdIds = new Set(existingProducts.map((p) => p.id));
        const mergedProducts = [
          ...existingProducts,
          ...INITIAL_PRODUCTS.filter((p) => !existingProdIds.has(p.id)),
        ];

        const existingUsers = Array.isArray(s.panelUsers) ? s.panelUsers : [];
        const existingUserIds = new Set(existingUsers.map((u) => u.id));
        const mergedUsers = [
          ...existingUsers,
          ...INITIAL_PANEL_USERS.filter((u) => !existingUserIds.has(u.id)),
        ];

        // Merge newly seeded subscriptions, invoices, and extra restaurant orders when migrating from < 4
        const existingSubs = Array.isArray(s.subscriptions) ? s.subscriptions : [];
        const existingSubRestIds = new Set(existingSubs.map((sub) => sub.restaurantId));
        const mergedSubscriptions = [
          ...existingSubs.map((sub) => ({
            ...sub,
            is_launch_offer:
              sub.is_launch_offer ??
              Boolean(sub.launch_price_until && sub.price_gs <= INITIAL_PLATFORM_PRICING.launchMonthlyPriceGs),
          })),
          ...seed.subscriptions.filter((sub) => !existingSubRestIds.has(sub.restaurantId)),
        ];

        const existingInvoices = Array.isArray(s.invoices) ? s.invoices : [];
        const existingInvIds = new Set(existingInvoices.map((inv) => inv.id));
        const mergedInvoices =
          version < 4
            ? [
                ...existingInvoices,
                ...seed.invoices.filter((inv) => !existingInvIds.has(inv.id)),
              ]
            : existingInvoices;

        const existingOrders = Array.isArray(s.orders) ? s.orders : [];
        const existingOrderIds = new Set(existingOrders.map((o) => o.id));
        const mergedOrders =
          version < 4
            ? [
                ...existingOrders,
                ...seed.orders.filter(
                  (o) => o.id.startsWith('ord_extra_') && !existingOrderIds.has(o.id)
                ),
              ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            : existingOrders;

        return {
          ...s,
          restaurants: mergedRestaurants.length > 0 ? mergedRestaurants : INITIAL_RESTAURANTS,
          categories: mergedCategories.length > 0 ? mergedCategories : INITIAL_CATEGORIES,
          products: mergedProducts.length > 0 ? mergedProducts : INITIAL_PRODUCTS,
          reusableOptionGroups:
            Array.isArray(s.reusableOptionGroups) && s.reusableOptionGroups.length > 0
              ? s.reusableOptionGroups
              : INITIAL_REUSABLE_OPTION_GROUPS,
          autoPromos:
            Array.isArray(s.autoPromos) && s.autoPromos.length > 0
              ? s.autoPromos
              : INITIAL_AUTO_PROMOS,
          panelUsers: mergedUsers.length > 0 ? mergedUsers : INITIAL_PANEL_USERS,
          subscriptions:
            mergedSubscriptions.length > 0 ? mergedSubscriptions : seed.subscriptions,
          invoices: mergedInvoices.length > 0 ? mergedInvoices : seed.invoices,
          orders: mergedOrders.length > 0 ? mergedOrders : seed.orders,
          platformPricing: s.platformPricing ?? INITIAL_PLATFORM_PRICING,
          announcements:
            Array.isArray(s.announcements) && s.announcements.length > 0
              ? s.announcements
              : adminSeed.announcements,
          dismissedAnnouncementIds: s.dismissedAnnouncementIds ?? {},
          auditLogs:
            Array.isArray(s.auditLogs) && s.auditLogs.length > 0
              ? s.auditLogs
              : adminSeed.auditLogs,
          adminUser: s.adminUser ?? null,
          impersonationSession: s.impersonationSession ?? null,
          panelPasswords: s.panelPasswords ?? {},
        };
      },
    }
  )
);

// Cross-tab synchronization via localStorage 'storage' event
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORE_STORAGE_KEY && event.newValue) {
      useTembiuStore.persist.rehydrate();
    }
  });
}
