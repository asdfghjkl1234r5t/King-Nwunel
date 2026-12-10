import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AiChatWidget } from './components/AiChatWidget';
import { CartDrawer } from './components/CartDrawer';
import { ClassicMenuRow } from './components/ClassicMenuRow';
import { DishDetailModal } from './components/DishDetailModal';
import { Header } from './components/Header';
import { MenuCard } from './components/MenuCard';
import { OrderHistoryModal } from './components/OrderHistoryModal';
import { MENU_CATEGORIES, MENU_ITEMS, RESTAURANT_INFO } from './data/menu';
import type {
  CartItem,
  CategoryFilter,
  ClientAction,
  FulfillmentType,
  MenuItem,
  OrderRecord,
  PaymentMethod,
} from './types';

const CART_STORAGE_KEY = 'dinaro_kitchen_cart_v1';
const ORDERS_STORAGE_KEY = 'dinaro_kitchen_orders_v1';

const CATEGORY_TABS: CategoryFilter[] = ['All', ...MENU_CATEGORIES];
const DIETARY_FILTERS = ['All Diets', 'Vegetarian', 'Vegan', 'Gluten-Free', 'Spicy'] as const;
type DietaryFilter = (typeof DIETARY_FILTERS)[number];

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<{
      itemId: string;
      quantity: number;
      notes?: string;
    }>;
    if (!Array.isArray(parsed)) return [];
    const hydrated: CartItem[] = [];
    for (const entry of parsed) {
      const found = MENU_ITEMS.find((m) => m.id === entry.itemId);
      if (found && entry.quantity > 0) {
        hydrated.push({
          item: found,
          quantity: Math.floor(entry.quantity),
          notes: entry.notes,
        });
      }
    }
    return hydrated;
  } catch {
    return [];
  }
}

function loadSavedOrders(): OrderRecord[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OrderRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>('All Diets');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [orders, setOrders] = useState<OrderRecord[]>(loadSavedOrders);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartStep, setCartStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const serialized = cart.map((c) => ({
        itemId: c.item.id,
        quantity: c.quantity,
        notes: c.notes,
      }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serialized));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const getCartQuantity = useCallback(
    (itemId: string) =>
      cart.find((c) => c.item.id === itemId)?.quantity ?? 0,
    [cart]
  );

  const handleAddToCart = useCallback(
    (item: MenuItem, quantity = 1, notes?: string) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.item.id === item.id);
        if (existing) {
          return prev.map((c) =>
            c.item.id === item.id
              ? {
                  ...c,
                  quantity: Math.min(25, c.quantity + quantity),
                  notes: notes ?? c.notes,
                }
              : c
          );
        }
        return [...prev, { item, quantity, notes }];
      });
      setToastMessage(`Added ${quantity}× ${item.name} to cart`);
    },
    []
  );

  const handleUpdateQuantity = useCallback((itemId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((c) => c.item.id !== itemId);
      }
      const exists = prev.some((c) => c.item.id === itemId);
      if (exists) {
        return prev.map((c) =>
          c.item.id === itemId
            ? { ...c, quantity: Math.min(25, quantity) }
            : c
        );
      }
      const found = MENU_ITEMS.find((m) => m.id === itemId);
      return found ? [...prev, { item: found, quantity }] : prev;
    });
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
  }, []);

  const createOrder = useCallback(
    (
      sourceCart: CartItem[],
      details: {
        customerName: string;
        phone: string;
        fulfillment: FulfillmentType;
        address?: string;
        paymentMethod: PaymentMethod;
        notes?: string;
      },
      source: 'web' | 'ai-assistant'
    ): OrderRecord => {
      const subtotal = sourceCart.reduce(
        (sum, entry) => sum + entry.item.price * entry.quantity,
        0
      );
      const deliveryFee =
        details.fulfillment === 'pickup' ||
        subtotal >= RESTAURANT_INFO.freeDeliveryThreshold
          ? 0
          : RESTAURANT_INFO.deliveryFee;
      const tax = Number((subtotal * RESTAURANT_INFO.taxRate).toFixed(2));
      const total = Number((subtotal + deliveryFee + tax).toFixed(2));

      const order: OrderRecord = {
        id: `DK-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString(),
        items: sourceCart,
        subtotal: Number(subtotal.toFixed(2)),
        deliveryFee,
        tax,
        total,
        fulfillment: details.fulfillment,
        paymentMethod: details.paymentMethod,
        customerName: details.customerName,
        phone: details.phone,
        address: details.address,
        notes: details.notes,
        estimatedReady:
          details.fulfillment === 'pickup' ? '15–20 min' : '25–35 min',
        source,
      };

      setOrders((prev) => [order, ...prev].slice(0, 15));
      setLatestOrder(order);
      setCart([]);
      setCartStep('confirmed');
      setIsCartOpen(true);
      return order;
    },
    []
  );

  const handleSubmitOrderFromDrawer = useCallback(
    (details: {
      customerName: string;
      phone: string;
      fulfillment: FulfillmentType;
      address?: string;
      paymentMethod: PaymentMethod;
      notes?: string;
    }) => createOrder(cart, details, 'web'),
    [cart, createOrder]
  );

  const handleReorder = useCallback((order: OrderRecord) => {
    setCart((prev) => {
      const next = [...prev];
      for (const entry of order.items) {
        const freshItem = MENU_ITEMS.find((m) => m.id === entry.item.id);
        if (!freshItem) continue;
        const existingIdx = next.findIndex((c) => c.item.id === freshItem.id);
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + entry.quantity,
          };
        } else {
          next.push({
            item: freshItem,
            quantity: entry.quantity,
            notes: entry.notes,
          });
        }
      }
      return next;
    });
    setCartStep('cart');
    setIsCartOpen(true);
  }, []);

  const navigateToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleExecuteAiActions = useCallback(
    (actions: ClientAction[]) => {
      // Compute an updated cart snapshot sequentially so chained actions (add + place_order) work together
      let snapshotCart = [...cart];

      for (const action of actions) {
        if (action.type === 'SET_CATEGORY') {
          setActiveCategory(action.category);
          setDietaryFilter('All Diets');
          navigateToSection('menu');
        } else if (action.type === 'SET_DIETARY') {
          if (
            DIETARY_FILTERS.includes(action.dietary as DietaryFilter)
          ) {
            setDietaryFilter(action.dietary as DietaryFilter);
            navigateToSection('menu');
          }
        } else if (action.type === 'SET_SEARCH') {
          setSearchQuery(action.query);
          navigateToSection('menu');
        } else if (action.type === 'SCROLL_TO') {
          navigateToSection(action.section);
        } else if (action.type === 'ADD_TO_CART') {
          const found = MENU_ITEMS.find((m) => m.id === action.itemId);
          if (found) {
            const idx = snapshotCart.findIndex((c) => c.item.id === found.id);
            if (idx >= 0) {
              snapshotCart[idx] = {
                ...snapshotCart[idx],
                quantity: snapshotCart[idx].quantity + action.quantity,
                notes: action.notes ?? snapshotCart[idx].notes,
              };
            } else {
              snapshotCart.push({
                item: found,
                quantity: action.quantity,
                notes: action.notes,
              });
            }
            setCart([...snapshotCart]);
            setToastMessage(`Added ${action.quantity}× ${found.name} to cart`);
          }
        } else if (action.type === 'UPDATE_CART_QUANTITY') {
          if (action.quantity <= 0) {
            snapshotCart = snapshotCart.filter(
              (c) => c.item.id !== action.itemId
            );
          } else {
            const idx = snapshotCart.findIndex(
              (c) => c.item.id === action.itemId
            );
            if (idx >= 0) {
              snapshotCart[idx] = {
                ...snapshotCart[idx],
                quantity: action.quantity,
              };
            } else {
              const found = MENU_ITEMS.find((m) => m.id === action.itemId);
              if (found) {
                snapshotCart.push({ item: found, quantity: action.quantity });
              }
            }
          }
          setCart([...snapshotCart]);
        } else if (action.type === 'OPEN_CART') {
          setCartStep(action.step ?? 'cart');
          setIsCartOpen(true);
        } else if (action.type === 'OPEN_ORDERS') {
          setIsOrdersOpen(true);
        } else if (action.type === 'PLACE_ORDER') {
          if (snapshotCart.length > 0) {
            createOrder(snapshotCart, action.order, 'ai-assistant');
            snapshotCart = [];
          }
        }
      }
    },
    [cart, createOrder, navigateToSection]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const matchesCategory =
        activeCategory === 'All' || item.category === activeCategory;
      const matchesDietary =
        dietaryFilter === 'All Diets' || item.dietary.includes(dietaryFilter);
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.dietary.some((d) => d.toLowerCase().includes(q));
      return matchesCategory && matchesDietary && matchesQuery;
    });
  }, [activeCategory, dietaryFilter, searchQuery]);

  const signatureItems = useMemo(
    () => filteredItems.filter((item) => Boolean(item.image)),
    [filteredItems]
  );

  const classicItems = useMemo(
    () => filteredItems.filter((item) => !item.image),
    [filteredItems]
  );

  const heroSignatureDish = useMemo(
    () =>
      MENU_ITEMS.find((m) => m.id === 'charcoal-mandi') ?? MENU_ITEMS[0],
    []
  );

  return (
    <div id="top" className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      <Header
        cartCount={cartCount}
        onOpenCart={() => {
          setCartStep('cart');
          setIsCartOpen(true);
        }}
        onOpenOrders={() => setIsOrdersOpen(true)}
        onNavigateSection={navigateToSection}
      />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <section className="border-b border-zinc-200 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-red-700 mb-3">
                  Breakfast · Main Meals · Snacks · Drinks
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.1] [text-wrap:balance]">
                  Freshly Fired, Served Simply.
                </h1>
                <p className="mt-4 text-base text-zinc-600 leading-relaxed max-w-xl">
                  From cast-iron morning shakshuka and smoky smash burgers to
                  charcoal chicken mandi and pressed coolers. Browse our menu
                  or ask the Menu Assistant to find dishes and place your order.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToSection('menu')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Explore Our Menu</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-900 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>Order via AI Chat</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <button
                  type="button"
                  onClick={() => setSelectedDish(heroSignatureDish)}
                  className="group relative block w-full h-full min-h-[260px] aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                >
                  <img
                    src={heroSignatureDish.image}
                    alt={heroSignatureDish.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 text-white flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-zinc-200">
                        House Signature · Main Meals
                      </p>
                      <p className="font-display text-xl sm:text-2xl font-semibold mt-0.5">
                        {heroSignatureDish.name}
                      </p>
                    </div>
                    <span className="text-base font-semibold tabular-nums shrink-0">
                      ${heroSignatureDish.price.toFixed(2)}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* 4-column summary strip */}
            <div className="mt-10 pt-8 border-t border-zinc-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Prepared to Order
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  Cooked fresh daily with house spices and local produce.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Four Full Categories
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  Breakfast, Main Meals, Snacks, and fresh pressed Drinks.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Pickup or Delivery
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  Free delivery on orders over ${RESTAURANT_INFO.freeDeliveryThreshold}.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Conversational Ordering
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  Ask our assistant for suggestions, filters, or instant checkout.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive Menu */}
        <section id="menu" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-zinc-200">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
                Our Menu
              </h2>
              <p className="text-sm text-zinc-600 mt-1.5">
                {filteredItems.length} dish{filteredItems.length === 1 ? '' : 'es'} available
                {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search burgers, mandi, vegan..."
                aria-label="Search menu dishes"
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Menu categories"
              className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-200/70 rounded-xl w-fit"
            >
              {CATEGORY_TABS.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-red-700 text-white shadow-sm'
                        : 'text-zinc-700 hover:text-zinc-900 hover:bg-white/60'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <label
                htmlFor="dietary-select"
                className="text-xs font-semibold text-zinc-500 whitespace-nowrap"
              >
                Dietary:
              </label>
              <select
                id="dietary-select"
                value={dietaryFilter}
                onChange={(e) => setDietaryFilter(e.target.value as DietaryFilter)}
                className="px-3 py-2 text-xs font-medium bg-white border border-zinc-300 rounded-lg text-zinc-800 focus:outline-none focus:ring-2 focus:ring-red-700"
              >
                {DIETARY_FILTERS.map((diet) => (
                  <option key={diet} value={diet}>
                    {diet}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="mt-10 p-10 bg-white border border-zinc-200 rounded-2xl text-center">
              <p className="text-base font-semibold text-zinc-900">
                No dishes match your current filter
              </p>
              <p className="text-sm text-zinc-600 mt-1">
                Try clearing your search or switching back to all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setDietaryFilter('All Diets');
                  setSearchQuery('');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {signatureItems.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-baseline justify-between mb-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
                      Signature Plates
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {signatureItems.map((item) => (
                      <MenuCard
                        key={item.id}
                        item={item}
                        quantityInCart={getCartQuantity(item.id)}
                        onAdd={(dish) => handleAddToCart(dish, 1)}
                        onUpdateQuantity={handleUpdateQuantity}
                        onSelect={setSelectedDish}
                      />
                    ))}
                  </div>
                </div>
              )}

              {classicItems.length > 0 && (
                <div id="classic-selections" className="mt-12">
                  <div className="flex items-baseline justify-between pb-3 border-b border-zinc-300">
                    <h3 className="font-display text-2xl font-semibold text-zinc-900">
                      Classic Kitchen Selections
                    </h3>
                    <span className="text-xs text-zinc-500">
                      Click any dish for ingredients & notes
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
                    {classicItems.map((item) => (
                      <ClassicMenuRow
                        key={item.id}
                        item={item}
                        quantityInCart={getCartQuantity(item.id)}
                        onAdd={(dish) => handleAddToCart(dish, 1)}
                        onUpdateQuantity={handleUpdateQuantity}
                        onSelect={setSelectedDish}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 3: Our Kitchen & Practical Info */}
        <section
          id="kitchen"
          className="border-t border-zinc-200 bg-white py-12 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-3xl font-semibold text-zinc-900">
                Crafted in Small Batches
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-2xl">
                Big Jojo&apos;s Eatery brings together charcoal-fired classics, crisp
                breakfast skillets, and bright house coolers in a streamlined
                neighborhood kitchen. Whether you are ordering a quick snack or
                a family meal, everything is prepared to order with transparent
                ingredients and allergen labels.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setIsOrdersOpen(true)}
                  className="px-4 py-2.5 rounded-lg border border-zinc-300 hover:border-zinc-900 text-sm font-medium text-zinc-800 transition-colors cursor-pointer"
                >
                  View Order History ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartStep('cart');
                    setIsCartOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>Open Cart ({cartCount})</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-zinc-50 border border-zinc-200 rounded-2xl p-6 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Clock
                  className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-zinc-900">Opening Hours</p>
                  <p className="text-zinc-600">{RESTAURANT_INFO.hours}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin
                  className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-zinc-900">Pickup Counter</p>
                  <p className="text-zinc-600">{RESTAURANT_INFO.location}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone
                  className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-zinc-900">Kitchen Desk</p>
                  <p className="text-zinc-600">{RESTAURANT_INFO.phone}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-zinc-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_712b5e8a.png"
              alt="Big Jojo's Eatery logo"
              className="w-9 h-9 rounded-full object-cover border border-zinc-200 shrink-0"
            />
            <span className="font-display text-base font-semibold text-zinc-900">
              Big Jojo&apos;s Eatery
            </span>
            <span aria-hidden="true">·</span>
            <span>{RESTAURANT_INFO.hours}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {MENU_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  navigateToSection('menu');
                }}
                className="hover:text-zinc-900 transition-colors cursor-pointer"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Cart Feedback Toast */}
      {toastMessage && !isCartOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-30 bg-zinc-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setCartStep('cart');
              setIsCartOpen(true);
            }}
            className="text-red-300 hover:text-white font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            View Cart
          </button>
        </div>
      )}

      <DishDetailModal
        item={selectedDish}
        onClose={() => setSelectedDish(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        step={cartStep}
        onStepChange={setCartStep}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={handleClearCart}
        onSubmitOrder={handleSubmitOrderFromDrawer}
        latestOrder={latestOrder}
        onOpenOrderHistory={() => setIsOrdersOpen(true)}
      />

      <OrderHistoryModal
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        orders={orders}
        onReorder={handleReorder}
      />

      <AiChatWidget
        isOpen={isChatOpen}
        onToggle={setIsChatOpen}
        cart={cart}
        activeCategory={activeCategory}
        onExecuteActions={handleExecuteAiActions}
        onAddToCart={(dish) => handleAddToCart(dish, 1)}
        onSelectDish={setSelectedDish}
      />
    </div>
  );
}
