import { useEffect } from 'react';
import { Clock, RotateCcw, X } from 'lucide-react';
import type { OrderRecord } from '../types';

interface OrderHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: OrderRecord[];
  onReorder: (order: OrderRecord) => void;
}

export function OrderHistoryModal({
  isOpen,
  onClose,
  orders,
  onReorder,
}: OrderHistoryModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-zinc-200 shadow-xl overflow-hidden max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <h2
            id="orders-modal-title"
            className="font-display text-xl font-semibold text-zinc-900"
          >
            Recent Orders
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order history"
            className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {orders.length === 0 ? (
            <div className="py-10 text-center">
              <Clock
                className="w-8 h-8 text-zinc-400 mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-zinc-900">
                No past orders yet
              </p>
              <p className="text-xs text-zinc-600 mt-1">
                Completed orders from checkout or the Menu Assistant will appear
                here.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/70 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">
                      Order #{order.id}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {new Date(order.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      · {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                    ${order.total.toFixed(2)}
                  </span>
                </div>

                <ul className="text-xs text-zinc-700 space-y-1 border-t border-zinc-200 pt-2.5">
                  {order.items.map((entry) => (
                    <li
                      key={entry.item.id}
                      className="flex justify-between gap-2"
                    >
                      <span>
                        <span className="tabular-nums font-medium">
                          {entry.quantity}×{' '}
                        </span>
                        {entry.item.name}
                      </span>
                      <span className="tabular-nums text-zinc-500">
                        ${(entry.item.price * entry.quantity).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onReorder(order);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white hover:border-red-700 hover:text-red-700 text-xs font-semibold text-zinc-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reorder Items</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
