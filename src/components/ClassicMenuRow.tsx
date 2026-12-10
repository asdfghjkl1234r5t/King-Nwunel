import { Minus, Plus } from 'lucide-react';
import type { MenuItem } from '../types';

interface ClassicMenuRowProps {
  item: MenuItem;
  quantityInCart: number;
  onAdd: (item: MenuItem) => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onSelect: (item: MenuItem) => void;
}

export function ClassicMenuRow({
  item,
  quantityInCart,
  onAdd,
  onUpdateQuantity,
  onSelect,
}: ClassicMenuRowProps) {
  return (
    <div className="py-4 border-b border-zinc-200 flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 mb-1">
          <span>{item.category}</span>
          {item.dietary.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.dietary.join(' / ')}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{item.prepTime}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(item)}
          className="text-left text-base font-semibold text-zinc-900 hover:text-red-700 transition-colors cursor-pointer"
        >
          {item.name}
        </button>

        <p className="text-sm text-zinc-600 leading-relaxed mt-1">
          {item.description}
        </p>
      </div>

      <div className="flex flex-col items-end gap-2 shrink-0">
        <span className="text-sm font-semibold text-zinc-900 tabular-nums">
          ${item.price.toFixed(2)}
        </span>

        {quantityInCart === 0 ? (
          <button
            type="button"
            onClick={() => onAdd(item)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 bg-white hover:border-red-700 hover:text-red-700 text-xs font-semibold text-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1 bg-zinc-100 rounded-lg p-1">
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, quantityInCart - 1)}
              aria-label={`Decrease quantity of ${item.name}`}
              className="w-7 h-7 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center text-xs font-semibold tabular-nums text-zinc-900">
              {quantityInCart}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, quantityInCart + 1)}
              aria-label={`Increase quantity of ${item.name}`}
              className="w-7 h-7 rounded-md bg-red-700 text-white flex items-center justify-center hover:bg-red-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
