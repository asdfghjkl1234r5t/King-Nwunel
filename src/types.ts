export type MenuCategory = 'Breakfast' | 'Main Meals' | 'Snacks' | 'Drinks';

export type CategoryFilter = 'All' | MenuCategory;

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  description: string;
  image?: string;
  featured?: boolean;
  tag: string;
  dietary: string[];
  prepTime: string;
  calories: number;
  allergens: string[];
  rating: string;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  notes?: string;
}

export type FulfillmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'Card on Delivery' | 'Pay at Counter' | 'Cash on Delivery';

export interface OrderRecord {
  id: string;
  createdAt: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  fulfillment: FulfillmentType;
  paymentMethod: PaymentMethod;
  customerName: string;
  phone: string;
  address?: string;
  notes?: string;
  estimatedReady: string;
  source: 'web' | 'ai-assistant';
}

export type ClientAction =
  | { type: 'SET_CATEGORY'; category: CategoryFilter }
  | { type: 'SET_DIETARY'; dietary: string }
  | { type: 'SET_SEARCH'; query: string }
  | { type: 'SCROLL_TO'; section: 'menu' | 'kitchen' }
  | { type: 'ADD_TO_CART'; itemId: string; quantity: number; notes?: string }
  | { type: 'UPDATE_CART_QUANTITY'; itemId: string; quantity: number }
  | { type: 'OPEN_CART'; step?: 'cart' | 'checkout' }
  | { type: 'OPEN_ORDERS' }
  | {
      type: 'PLACE_ORDER';
      order: {
        customerName: string;
        phone: string;
        fulfillment: FulfillmentType;
        address?: string;
        paymentMethod: PaymentMethod;
        notes?: string;
      };
    };

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedItems?: MenuItem[];
  actionSummary?: string[];
  isError?: boolean;
}
