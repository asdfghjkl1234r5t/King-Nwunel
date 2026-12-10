import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menu';
import type {
  CartItem,
  FulfillmentType,
  OrderRecord,
  PaymentMethod,
} from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  step: 'cart' | 'checkout' | 'confirmed';
  onStepChange: (step: 'cart' | 'checkout' | 'confirmed') => void;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onClearCart: () => void;
  onSubmitOrder: (details: {
    customerName: string;
    phone: string;
    fulfillment: FulfillmentType;
    address?: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => OrderRecord;
  latestOrder: OrderRecord | null;
  onOpenOrderHistory: () => void;
}

export function CartDrawer({
  isOpen,
  step,
  onStepChange,
  onClose,
  cart,
  onUpdateQuantity,
  onClearCart,
  onSubmitOrder,
  latestOrder,
  onOpenOrderHistory,
}: CartDrawerProps) {
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Card on Delivery');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (fulfillment === 'pickup' && paymentMethod !== 'Pay at Counter') {
      setPaymentMethod('Pay at Counter');
    } else if (fulfillment === 'delivery' && paymentMethod === 'Pay at Counter') {
      setPaymentMethod('Card on Delivery');
    }
  }, [fulfillment, paymentMethod]);

  if (!isOpen) return null;

  const subtotal = cart.reduce(
    (sum, entry) => sum + entry.item.price * entry.quantity,
    0
  );
  const deliveryFee =
    cart.length === 0 ||
    fulfillment === 'pickup' ||
    subtotal >= RESTAURANT_INFO.freeDeliveryThreshold
      ? 0
      : RESTAURANT_INFO.deliveryFee;
  const tax = Number((subtotal * RESTAURANT_INFO.taxRate).toFixed(2));
  const total = Number((subtotal + deliveryFee + tax).toFixed(2));
  const amountToFreeDelivery = Math.max(
    0,
    RESTAURANT_INFO.freeDeliveryThreshold - subtotal
  );

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!customerName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setFormError('Please enter a valid contact phone number.');
      return;
    }
    if (fulfillment === 'delivery' && !address.trim()) {
      setFormError('Please enter your delivery street address.');
      return;
    }

    onSubmitOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      fulfillment,
      address: fulfillment === 'delivery' ? address.trim() : undefined,
      paymentMethod,
      notes: notes.trim() || undefined,
    });
    setFormError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and checkout"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-zinc-200 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  onStepChange('cart');
                }}
                aria-label="Back to cart"
                className="w-8 h-8 rounded-lg border border-zinc-200 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-xl font-semibold text-zinc-900">
              {step === 'cart' && 'Your Cart'}
              {step === 'checkout' && 'Checkout'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-9 h-9 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'confirmed' && latestOrder ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-emerald-950">
                  Order #{latestOrder.id} Confirmed
                </p>
                <p className="text-xs text-emerald-800 mt-1">
                  Preparing in kitchen · Estimated ready in{' '}
                  {latestOrder.estimatedReady}.
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm border-b border-zinc-200 pb-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Customer & Fulfillment
              </p>
              <p className="font-medium text-zinc-900">
                {latestOrder.customerName} · {latestOrder.phone}
              </p>
              <p className="text-zinc-600">
                {latestOrder.fulfillment === 'delivery'
                  ? `Delivery to ${latestOrder.address}`
                  : `Pickup at ${RESTAURANT_INFO.location}`}
              </p>
              <p className="text-zinc-600">
                Payment: {latestOrder.paymentMethod}
              </p>
              {latestOrder.notes && (
                <p className="text-zinc-600">Note: {latestOrder.notes}</p>
              )}
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Receipt Summary
              </p>
              {latestOrder.items.map((entry) => (
                <div
                  key={entry.item.id}
                  className="flex items-start justify-between gap-3 text-sm"
                >
                  <div>
                    <span className="font-medium text-zinc-900 tabular-nums">
                      {entry.quantity}×{' '}
                    </span>
                    <span className="text-zinc-800">{entry.item.name}</span>
                    {entry.notes && (
                      <p className="text-xs text-zinc-500">{entry.notes}</p>
                    )}
                  </div>
                  <span className="font-medium text-zinc-900 tabular-nums shrink-0">
                    ${(entry.item.price * entry.quantity).toFixed(2)}
                  </span>
                </div>
              ))}

              <div className="pt-3 border-t border-zinc-200 space-y-1.5 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    ${latestOrder.subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>
                    {latestOrder.fulfillment === 'delivery'
                      ? 'Delivery fee'
                      : 'Pickup fee'}
                  </span>
                  <span className="tabular-nums">
                    {latestOrder.deliveryFee === 0
                      ? 'Free'
                      : `$${latestOrder.deliveryFee.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Tax</span>
                  <span className="tabular-nums">
                    ${latestOrder.tax.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-zinc-900 pt-2 border-t border-zinc-200">
                  <span>Total</span>
                  <span className="tabular-nums">
                    ${latestOrder.total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Continue Browsing Menu
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOrderHistory();
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-sm font-medium transition-colors cursor-pointer"
              >
                View Order History
              </button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-14 h-14 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 mb-4">
              <ShoppingBag className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-zinc-900">
              Your cart is empty
            </h3>
            <p className="text-sm text-zinc-600 mt-1 max-w-xs">
              Add dishes from Breakfast, Main Meals, Snacks, or Drinks—or ask
              our Menu Assistant to recommend a meal.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Browse Menu
            </button>
          </div>
        ) : step === 'cart' ? (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-zinc-200">
              <div className="pb-4 flex items-center justify-between gap-3">
                <div
                  className="inline-flex rounded-lg bg-zinc-100 p-1 flex-1"
                  role="group"
                  aria-label="Fulfillment option"
                >
                  <button
                    type="button"
                    onClick={() => setFulfillment('delivery')}
                    className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'delivery'
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('pickup')}
                    className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'pickup'
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Pickup (Free)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs font-medium text-zinc-500 hover:text-red-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Clear all
                </button>
              </div>

              {cart.map(({ item, quantity, notes: itemNotes }) => (
                <div key={item.id} className="py-4 flex gap-3.5 items-start">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover bg-zinc-100 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 shrink-0">
                      <Utensils className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-900 truncate">
                        {item.name}
                      </h3>
                      <span className="text-sm font-semibold text-zinc-900 tabular-nums shrink-0">
                        ${(item.price * quantity).toFixed(2)}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                      ${item.price.toFixed(2)} each
                    </p>

                    {itemNotes && (
                      <p className="text-xs text-zinc-600 mt-1 italic">
                        Note: {itemNotes}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center gap-1 bg-zinc-100 rounded-md p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, quantity - 1)}
                          aria-label={`Decrease ${item.name}`}
                          className="w-7 h-7 rounded bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, quantity + 1)}
                          aria-label={`Increase ${item.name}`}
                          className="w-7 h-7 rounded bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, 0)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 text-zinc-400 hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-zinc-200 bg-zinc-50 space-y-4 shrink-0">
              {fulfillment === 'delivery' && (
                <p className="text-xs text-zinc-600">
                  {amountToFreeDelivery > 0 ? (
                    <>
                      Add{' '}
                      <span className="font-semibold text-zinc-900 tabular-nums">
                        ${amountToFreeDelivery.toFixed(2)}
                      </span>{' '}
                      more for free delivery.
                    </>
                  ) : (
                    <span className="font-medium text-emerald-700">
                      Free delivery unlocked on this order.
                    </span>
                  )}
                </p>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>
                    {fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                  </span>
                  <span className="tabular-nums">
                    {deliveryFee === 0 ? 'Free' : `$${deliveryFee.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Estimated tax (8%)</span>
                  <span className="tabular-nums">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold text-zinc-900 pt-2 border-t border-zinc-200">
                  <span>Total</span>
                  <span className="tabular-nums">${total.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStepChange('checkout')}
                className="w-full py-3 px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors cursor-pointer tabular-nums"
              >
                Proceed to Checkout · ${total.toFixed(2)}
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={handleCheckoutSubmit}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <span className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Order Method
                </span>
                <div className="inline-flex w-full rounded-lg bg-zinc-100 p-1">
                  <button
                    type="button"
                    onClick={() => setFulfillment('delivery')}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'delivery'
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600'
                    }`}
                  >
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('pickup')}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'pickup'
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600'
                    }`}
                  >
                    Pickup ({RESTAURANT_INFO.location.split(',')[0]})
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(555) 234-5678"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
                />
              </div>

              {fulfillment === 'delivery' && (
                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Delivery Street Address
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="742 Evergreen Terrace, Apt 4B"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="checkout-payment"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Payment Method
                </label>
                <select
                  id="checkout-payment"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
                >
                  {fulfillment === 'delivery' ? (
                    <>
                      <option value="Card on Delivery">Card on Delivery</option>
                      <option value="Cash on Delivery">Cash on Delivery</option>
                    </>
                  ) : (
                    <>
                      <option value="Pay at Counter">Pay at Counter</option>
                      <option value="Cash on Delivery">Cash at Counter</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="checkout-notes"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Kitchen or Delivery Notes (Optional)
                </label>
                <textarea
                  id="checkout-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ring doorbell on arrival, extra napkins..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700 resize-none"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  {formError}
                </p>
              )}
            </div>

            <div className="p-6 border-t border-zinc-200 bg-zinc-50 space-y-3 shrink-0">
              <div className="flex justify-between text-sm font-semibold text-zinc-900">
                <span>
                  Order Total ({cart.reduce((s, c) => s + c.quantity, 0)} items)
                </span>
                <span className="tabular-nums">${total.toFixed(2)}</span>
              </div>
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors cursor-pointer tabular-nums"
              >
                Place Order · ${total.toFixed(2)}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
