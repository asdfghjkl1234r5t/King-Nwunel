import { useState } from 'react';
import { Minus, Plus, Utensils } from 'lucide-react';
import type { MenuItem } from '../types';

interface MenuCardProps {
  item: MenuItem;
  quantityInCart: number;
  onAdd: (item: MenuItem) => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onSelect: (item: MenuItem) => void;
}

export function MenuCard({
  item,
  quantityInCart,
  onAdd,
  onUpdateQuantity,
  onSelect,
}: MenuCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-700"
        aria-label={`View details for ${item.name}`}
      >
        {item.image && !imgError ? (
          <img
            src={item.image}
            alt={item.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-100 to-zinc-200 text-zinc-500 p-4">
            <Utensils className="w-7 h-7" aria-hidden="true" />
            <span className="text-xs font-medium text-center text-zinc-600">
              {item.name}
            </span>
          </div>
        )}
      </button>

      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 mb-1.5">
          <span>{item.category}</span>
          <span aria-hidden="true">·</span>
          <span>{item.rating}</span>
          <span aria-hidden="true">·</span>
          <span>{item.tag}</span>
        </div>

        <div className="flex items-baseline justify-between gap-3 mb-2">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="text-left text-base font-semibold text-zinc-900 hover:text-red-700 transition-colors cursor-pointer"
          >
            {item.name}
          </button>
          <span className="text-base font-semibold text-zinc-900 tabular-nums shrink-0">
            ${item.price.toFixed(2)}
          </span>
        </div>

        <p className="text-sm text-zinc-600 leading-relaxed line-clamp-2 mb-4">
          {item.description}
        </p>

        <div className="mt-auto pt-1">
          {quantityInCart === 0 ? (
            <button
              type="button"
              onClick={() => onAdd(item)}
              className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-red-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
            >
              Add to Cart
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3 bg-zinc-100 rounded-lg p-1">
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.id, quantityInCart - 1)}
                aria-label={`Decrease quantity of ${item.name}`}
                className="w-9 h-9 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                {quantityInCart} in cart
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.id, quantityInCart + 1)}
                aria-label={`Increase quantity of ${item.name}`}
                className="w-9 h-9 rounded-md bg-red-700 hover:bg-red-800 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
