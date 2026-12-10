import { useState, useEffect } from 'react';
import { Minus, Plus, Utensils, X } from 'lucide-react';
import type { MenuItem } from '../types';

interface DishDetailModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (item: MenuItem, quantity: number, notes?: string) => void;
}

export function DishDetailModal({
  item,
  onClose,
  onAddToCart,
}: DishDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setNotes('');
    setImgError(false);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const lineTotal = item.price * quantity;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddToCart(item, quantity, notes.trim() || undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-white rounded-2xl border border-zinc-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dish details"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 border border-zinc-200 flex items-center justify-center text-zinc-700 hover:text-zinc-900 shadow-sm cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {item.image && !imgError ? (
          <div className="aspect-[16/10] w-full bg-zinc-100 shrink-0">
            <img
              src={item.image}
              alt={item.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="py-8 px-6 bg-zinc-100 flex items-center gap-3 border-b border-zinc-200">
            <div className="w-11 h-11 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-600">
              <Utensils className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-xs text-zinc-500">
              {item.category} · {item.tag}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1.5">
              <span>{item.category}</span>
              <span aria-hidden="true">·</span>
              <span>{item.prepTime}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{item.calories} kcal</span>
            </div>

            <div className="flex items-baseline justify-between gap-4">
              <h3
                id="dish-modal-title"
                className="font-display text-2xl font-semibold text-zinc-900"
              >
                {item.name}
              </h3>
              <span className="text-lg font-semibold text-zinc-900 tabular-nums shrink-0">
                ${item.price.toFixed(2)}
              </span>
            </div>

            <p className="text-sm text-zinc-600 leading-relaxed mt-2">
              {item.description}
            </p>
          </div>

          <div className="pt-3 border-t border-zinc-200 text-xs text-zinc-600 space-y-1">
            {item.dietary.length > 0 && (
              <p>
                <span className="font-semibold text-zinc-800">Dietary: </span>
                {item.dietary.join(', ')}
              </p>
            )}
            <p>
              <span className="font-semibold text-zinc-800">Allergens: </span>
              {item.allergens.length > 0 ? item.allergens.join(', ') : 'None listed'}
            </p>
          </div>

          <div>
            <label
              htmlFor="dish-special-notes"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              Special Instructions (Optional)
            </label>
            <input
              id="dish-special-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., No onions, sauce on the side, extra spicy"
              maxLength={140}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center gap-1 bg-zinc-100 rounded-lg p-1 shrink-0">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-9 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-9 h-9 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              className="flex-1 py-2.5 px-5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors cursor-pointer tabular-nums"
            >
              Add to Cart · ${lineTotal.toFixed(2)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
