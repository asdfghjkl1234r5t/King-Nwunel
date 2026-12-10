import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { MENU_ITEMS, RESTAURANT_INFO } from '../data/menuCatalog.mjs';

export class ChatHttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'ChatHttpError';
    this.statusCode = statusCode;
  }
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ChatHttpError(
      500,
      'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in your environment variables or Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 12000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err) {
  const raw = err instanceof Error ? err.message : String(err ?? '');

  try {
    const parsed = JSON.parse(raw);
    const code = parsed?.error?.code;
    const innerMsg = parsed?.error?.message;
    const statusText = parsed?.error?.status;

    if (
      code === 400 ||
      code === 403 ||
      statusText === 'PERMISSION_DENIED' ||
      raw.includes('API_KEY_INVALID')
    ) {
      return {
        status: 500,
        message:
          'The Gemini API key appears invalid or missing permissions. Please check GEMINI_API_KEY in Settings > Secrets or your environment variables.',
      };
    }
    if (code === 429 || statusText === 'RESOURCE_EXHAUSTED') {
      return {
        status: 429,
        message:
          'The menu assistant is temporarily rate-limited. Please wait a moment and try again.',
      };
    }
    if (code === 503 || statusText === 'UNAVAILABLE') {
      return {
        status: 503,
        message:
          'The AI service is briefly busy right now. Please try your message again in a few seconds.',
      };
    }
    if (innerMsg) {
      return { status: code && code >= 400 ? code : 502, message: innerMsg };
    }
  } catch {
    // Raw message is plain text
  }

  if (
    raw.includes('GEMINI_API_KEY') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED')
  ) {
    return { status: 500, message: raw };
  }

  return {
    status: 502,
    message: raw || 'Unable to reach the menu assistant right now.',
  };
}

function isTransientError(err) {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('500') ||
    msg.includes('INTERNAL') ||
    msg.includes('fetch failed') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('Timeout')
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const navigateMenuTool = {
  name: 'navigate_menu',
  description:
    'Filter or navigate the restaurant menu UI to help the user find categories, dietary options, search dishes, or jump to a page section.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category: {
        type: Type.STRING,
        description:
          'Category filter to activate: "All", "Breakfast", "Main Meals", "Snacks", or "Drinks".',
      },
      dietary: {
        type: Type.STRING,
        description:
          'Optional dietary filter: "All Diets", "Vegetarian", "Vegan", "Gluten-Free", or "Spicy".',
      },
      searchQuery: {
        type: Type.STRING,
        description:
          'Optional search text to filter dishes in the menu grid (pass empty string "" to clear search).',
      },
      scrollTo: {
        type: Type.STRING,
        description:
          'Optional section to scroll into view: "menu" or "kitchen".',
      },
    },
  },
};

const recommendDishesTool = {
  name: 'recommend_dishes',
  description:
    'Attach interactive dish cards to your reply when recommending specific menu items so the user can view prices and add them with one click.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      itemIds: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          "Exact menu item IDs from the Big Jojo's Eatery catalog to highlight as clickable cards.",
      },
    },
    required: ['itemIds'],
  },
};

const addToCartTool = {
  name: 'add_to_cart',
  description:
    'Add one or more units of a specific dish to the customer cart.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      itemId: {
        type: Type.STRING,
        description: 'Exact menu item ID from the catalog.',
      },
      quantity: {
        type: Type.NUMBER,
        description: 'Number of portions to add (positive integer, default 1).',
      },
      notes: {
        type: Type.STRING,
        description:
          'Optional kitchen preparation note (e.g., "no onions", "extra sauce").',
      },
    },
    required: ['itemId', 'quantity'],
  },
};

const updateCartQuantityTool = {
  name: 'update_cart_quantity',
  description:
    'Update the quantity of an item currently in the cart, or set quantity to 0 to remove it.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      itemId: {
        type: Type.STRING,
        description: 'Exact menu item ID to update or remove.',
      },
      quantity: {
        type: Type.NUMBER,
        description: 'New total quantity in the cart. Use 0 to remove the item.',
      },
    },
    required: ['itemId', 'quantity'],
  },
};

const openCartOrCheckoutTool = {
  name: 'open_cart_or_checkout',
  description:
    'Open the Cart & Checkout slide-over drawer for the user, or open their Order History.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      destination: {
        type: Type.STRING,
        description:
          'Where to navigate: "cart" (review items), "checkout" (fill delivery/payment details), or "orders" (view past orders).',
      },
    },
    required: ['destination'],
  },
};

const placeOrderTool = {
  name: 'place_order',
  description:
    'Submit and confirm the customer order ONLY after the cart has at least 1 item and the customer has provided their name, phone number, fulfillment choice (delivery or pickup), and delivery address (if delivery).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      customerName: {
        type: Type.STRING,
        description: 'Full name of the customer.',
      },
      phone: {
        type: Type.STRING,
        description: 'Contact phone number.',
      },
      fulfillment: {
        type: Type.STRING,
        description: 'Must be "delivery" or "pickup".',
      },
      address: {
        type: Type.STRING,
        description:
          'Street address for delivery (required when fulfillment is "delivery").',
      },
      paymentMethod: {
        type: Type.STRING,
        description:
          'One of: "Card on Delivery", "Pay at Counter", or "Cash on Delivery".',
      },
      notes: {
        type: Type.STRING,
        description: 'Optional delivery or pickup instructions.',
      },
    },
    required: ['customerName', 'phone', 'fulfillment'],
  },
};

const TOOLS = [
  {
    functionDeclarations: [
      navigateMenuTool,
      recommendDishesTool,
      addToCartTool,
      updateCartQuantityTool,
      openCartOrCheckoutTool,
      placeOrderTool,
    ],
  },
];

const VALID_CATEGORIES = ['All', 'Breakfast', 'Main Meals', 'Snacks', 'Drinks'];
const VALID_DIETARY = ['All Diets', 'Vegetarian', 'Vegan', 'Gluten-Free', 'Spicy'];

async function generateWithRetry(ai, contents, systemInstruction, useTools) {
  const attempts = [
    {
      model: 'gemini-4-hydrogen',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      delayMs: 0,
    },
    {
      model: 'gemini-4-hydrogen',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      delayMs: 450,
    },
    {
      model: 'gemini-3.1-flash-lite',
      delayMs: 300,
    },
  ];

  let lastError;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      return await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          ...(attempt.thinkingConfig
            ? { thinkingConfig: attempt.thinkingConfig }
            : {}),
          ...(useTools ? { tools: TOOLS } : {}),
        },
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

function buildSystemInstruction(cart, activeCategory) {
  const menuSummary = MENU_ITEMS.map(
    (item) =>
      `- id: "${item.id}" | name: "${item.name}" | category: "${item.category}" | price: $${item.price.toFixed(2)} | dietary: [${item.dietary.join(', ')}] | allergens: [${item.allergens.join(', ') || 'None'}] | prep: ${item.prepTime} | calories: ${item.calories} | desc: ${item.description}`
  ).join('\n');

  const cartSummary =
    cart.length === 0
      ? 'Cart is currently empty.'
      : cart
          .map(
            (c) =>
              `- ${c.quantity}x ${c.name} (id: "${c.id}", $${c.price.toFixed(2)} each${c.notes ? `, note: "${c.notes}"` : ''})`
          )
          .join('\n');

  const subtotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  return `You are Big Jojo's Assistant, a warm, concise, and helpful restaurant concierge for ${RESTAURANT_INFO.name}.
Hours: ${RESTAURANT_INFO.hours}
Location: ${RESTAURANT_INFO.location}
Phone: ${RESTAURANT_INFO.phone}
Delivery: $${RESTAURANT_INFO.deliveryFee.toFixed(2)} (free over $${RESTAURANT_INFO.freeDeliveryThreshold.toFixed(2)}), estimated ${RESTAURANT_INFO.prepEstimate}. Tax is ${(RESTAURANT_INFO.taxRate * 100).toFixed(0)}%.

Current UI category filter: "${activeCategory}"
Current Customer Cart (subtotal $${subtotal.toFixed(2)}):
${cartSummary}

Authoritative Menu Catalog:
${menuSummary}

Guidelines:
1. Only recommend dishes, prices, allergens, and prep times from the Authoritative Menu Catalog above. Never invent dishes or prices.
2. When the user asks to browse or filter a category (Breakfast, Main Meals, Snacks, Drinks), dietary preference (Vegetarian, Vegan, Gluten-Free, Spicy), or search for a dish/ingredient, call navigate_menu so the page updates live!
3. When recommending 1–4 specific dishes, call recommend_dishes with their exact itemIds so interactive cards appear in the chat.
4. When the user wants to add, remove, or change quantities in their cart, call add_to_cart or update_cart_quantity immediately with exact itemIds.
5. When the user wants to check out or place an order:
   - If the cart is empty, let them know and suggest popular items or help them add items first.
   - If they haven't given their name, phone number, fulfillment type ("delivery" or "pickup"), and delivery address (if delivery), ask politely for the missing details in one short message, OR offer to open the checkout form via open_cart_or_checkout({ destination: "checkout" }).
   - Once you have name, phone, fulfillment (and address for delivery), call place_order!
6. Keep responses friendly, natural, scannable, and concise (2–4 short sentences unless listing a few options).`;
}

export async function processChatRequest(body) {
  const ai = getGeminiClient();

  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  if (rawMessages.length === 0) {
    throw new ChatHttpError(400, 'Messages array is required.');
  }

  const workingCart = [];
  for (const entry of body.cart ?? []) {
    const menuItem = MENU_ITEMS.find((m) => m.id === entry?.item?.id);
    const qty = Number(entry?.quantity);
    if (menuItem && Number.isFinite(qty) && qty > 0) {
      workingCart.push({
        item: menuItem,
        quantity: Math.floor(qty),
        notes: entry.notes,
      });
    }
  }

  const activeCategory =
    typeof body.activeCategory === 'string' &&
    VALID_CATEGORIES.includes(body.activeCategory)
      ? body.activeCategory
      : 'All';

  const cleanedMessages = rawMessages
    .slice(-14)
    .filter((m) => typeof m.text === 'string' && m.text.trim().length > 0);

  while (cleanedMessages.length > 0 && cleanedMessages[0].role === 'assistant') {
    cleanedMessages.shift();
  }

  if (cleanedMessages.length === 0) {
    throw new ChatHttpError(400, 'Please enter a message.');
  }

  const contents = cleanedMessages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text.trim() }],
  }));

  const systemInstruction = buildSystemInstruction(
    workingCart.map((c) => ({
      id: c.item.id,
      name: c.item.name,
      quantity: c.quantity,
      price: c.item.price,
      notes: c.notes,
    })),
    activeCategory
  );

  const clientActions = [];
  const suggestedIds = new Set();
  const actionSummary = [];

  let currentContents = [...contents];
  let finalReplyText = '';

  try {
    for (let round = 0; round < 4; round++) {
      const response = await generateWithRetry(
        ai,
        currentContents,
        systemInstruction,
        round < 3
      );

      const candidateContent = response.candidates?.[0]?.content;
      const functionCalls = response.functionCalls;

      if (!functionCalls || functionCalls.length === 0) {
        finalReplyText = (response.text ?? '').trim();
        break;
      }

      const functionResponseParts = [];

      for (const call of functionCalls) {
        const args = call.args ?? {};
        let toolResult = { ok: true };

        if (call.name === 'navigate_menu') {
          const cat = typeof args.category === 'string' ? args.category : undefined;
          const diet = typeof args.dietary === 'string' ? args.dietary : undefined;
          const hasSearch = typeof args.searchQuery === 'string';

          if (cat && VALID_CATEGORIES.includes(cat)) {
            clientActions.push({ type: 'SET_CATEGORY', category: cat });
            actionSummary.push(`Filtered menu to ${cat}`);
            if (!hasSearch) {
              clientActions.push({ type: 'SET_SEARCH', query: '' });
            }
          }
          if (diet && VALID_DIETARY.includes(diet)) {
            clientActions.push({ type: 'SET_DIETARY', dietary: diet });
            if (diet !== 'All Diets') {
              actionSummary.push(`Applied ${diet} filter`);
            }
          }
          if (hasSearch) {
            const q = String(args.searchQuery);
            clientActions.push({ type: 'SET_SEARCH', query: q });
            if (q.trim()) {
              actionSummary.push(`Searched "${q.trim()}"`);
            }
          }
          if (args.scrollTo === 'menu' || args.scrollTo === 'kitchen') {
            clientActions.push({ type: 'SCROLL_TO', section: args.scrollTo });
          }
          toolResult = {
            ok: true,
            appliedCategory: cat ?? activeCategory,
            appliedDietary: diet ?? 'All Diets',
            searchQuery: args.searchQuery ?? '',
          };
        } else if (call.name === 'recommend_dishes') {
          const rawIds = Array.isArray(args.itemIds) ? args.itemIds : [];
          const matched = [];
          for (const id of rawIds) {
            if (typeof id === 'string') {
              const found = MENU_ITEMS.find((m) => m.id === id);
              if (found) {
                suggestedIds.add(found.id);
                matched.push(found.name);
              }
            }
          }
          toolResult = {
            ok: matched.length > 0,
            highlightedDishes: matched,
          };
        } else if (call.name === 'add_to_cart') {
          const itemId = typeof args.itemId === 'string' ? args.itemId : '';
          const rawQty = Number(args.quantity ?? 1);
          const quantity =
            Number.isFinite(rawQty) && rawQty >= 1
              ? Math.min(20, Math.floor(rawQty))
              : 1;
          const notes =
            typeof args.notes === 'string' && args.notes.trim()
              ? args.notes.trim()
              : undefined;

          const found = MENU_ITEMS.find((m) => m.id === itemId);
          if (!found) {
            toolResult = {
              ok: false,
              error: `No menu item found with id "${itemId}".`,
            };
          } else {
            const existing = workingCart.find((c) => c.item.id === found.id);
            if (existing) {
              existing.quantity += quantity;
              if (notes) existing.notes = notes;
            } else {
              workingCart.push({ item: found, quantity, notes });
            }
            clientActions.push({
              type: 'ADD_TO_CART',
              itemId: found.id,
              quantity,
              notes,
            });
            suggestedIds.add(found.id);
            actionSummary.push(`Added ${quantity}× ${found.name} to cart`);
            const newSubtotal = workingCart.reduce(
              (sum, c) => sum + c.item.price * c.quantity,
              0
            );
            toolResult = {
              ok: true,
              added: {
                id: found.id,
                name: found.name,
                quantity,
                price: found.price,
              },
              cartSubtotal: Number(newSubtotal.toFixed(2)),
              cartItemCount: workingCart.reduce((sum, c) => sum + c.quantity, 0),
            };
          }
        } else if (call.name === 'update_cart_quantity') {
          const itemId = typeof args.itemId === 'string' ? args.itemId : '';
          const rawQty = Number(args.quantity ?? 0);
          const quantity = Number.isFinite(rawQty)
            ? Math.max(0, Math.floor(rawQty))
            : 0;
          const found = MENU_ITEMS.find((m) => m.id === itemId);

          if (!found) {
            toolResult = { ok: false, error: `Unknown itemId "${itemId}".` };
          } else {
            const idx = workingCart.findIndex((c) => c.item.id === found.id);
            if (quantity === 0) {
              if (idx >= 0) workingCart.splice(idx, 1);
              actionSummary.push(`Removed ${found.name} from cart`);
            } else if (idx >= 0) {
              workingCart[idx].quantity = quantity;
              actionSummary.push(`Updated ${found.name} to ${quantity}`);
            } else {
              workingCart.push({ item: found, quantity });
              actionSummary.push(`Set ${found.name} to ${quantity}`);
            }
            clientActions.push({
              type: 'UPDATE_CART_QUANTITY',
              itemId: found.id,
              quantity,
            });
            const newSubtotal = workingCart.reduce(
              (sum, c) => sum + c.item.price * c.quantity,
              0
            );
            toolResult = {
              ok: true,
              itemId: found.id,
              quantity,
              cartSubtotal: Number(newSubtotal.toFixed(2)),
            };
          }
        } else if (call.name === 'open_cart_or_checkout') {
          const dest = String(args.destination ?? 'cart');
          if (dest === 'orders') {
            clientActions.push({ type: 'OPEN_ORDERS' });
            actionSummary.push('Opened order history');
          } else if (dest === 'checkout') {
            clientActions.push({ type: 'OPEN_CART', step: 'checkout' });
            actionSummary.push('Opened checkout');
          } else {
            clientActions.push({ type: 'OPEN_CART', step: 'cart' });
            actionSummary.push('Opened cart');
          }
          toolResult = { ok: true, opened: dest };
        } else if (call.name === 'place_order') {
          const customerName =
            typeof args.customerName === 'string' ? args.customerName.trim() : '';
          const phone = typeof args.phone === 'string' ? args.phone.trim() : '';
          const fulfillment = args.fulfillment === 'pickup' ? 'pickup' : 'delivery';
          const address =
            typeof args.address === 'string' ? args.address.trim() : '';
          const rawPayment =
            typeof args.paymentMethod === 'string' ? args.paymentMethod : '';
          const paymentMethod =
            rawPayment === 'Pay at Counter' ||
            rawPayment === 'Cash on Delivery' ||
            rawPayment === 'Card on Delivery'
              ? rawPayment
              : fulfillment === 'pickup'
                ? 'Pay at Counter'
                : 'Card on Delivery';
          const notes =
            typeof args.notes === 'string' ? args.notes.trim() : undefined;

          if (workingCart.length === 0) {
            toolResult = {
              ok: false,
              error: 'Cannot place an order because the cart is empty.',
            };
          } else if (!customerName || !phone) {
            toolResult = {
              ok: false,
              error:
                'Customer name and phone number are required to place an order.',
            };
          } else if (fulfillment === 'delivery' && !address) {
            toolResult = {
              ok: false,
              error: 'A delivery street address is required for delivery orders.',
            };
          } else {
            const subtotal = workingCart.reduce(
              (sum, c) => sum + c.item.price * c.quantity,
              0
            );
            const deliveryFee =
              fulfillment === 'pickup' ||
              subtotal >= RESTAURANT_INFO.freeDeliveryThreshold
                ? 0
                : RESTAURANT_INFO.deliveryFee;
            const tax = Number((subtotal * RESTAURANT_INFO.taxRate).toFixed(2));
            const total = Number((subtotal + deliveryFee + tax).toFixed(2));

            clientActions.push({
              type: 'PLACE_ORDER',
              order: {
                customerName,
                phone,
                fulfillment,
                address: fulfillment === 'delivery' ? address : undefined,
                paymentMethod,
                notes,
              },
            });
            actionSummary.push(`Order confirmed · $${total.toFixed(2)}`);
            toolResult = {
              ok: true,
              status: 'confirmed',
              customerName,
              fulfillment,
              total,
              estimatedReady:
                fulfillment === 'pickup' ? '15–20 minutes' : '25–35 minutes',
            };
          }
        }

        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: toolResult,
          },
        });
      }

      if (!candidateContent) break;

      currentContents = [
        ...currentContents,
        candidateContent,
        { role: 'user', parts: functionResponseParts },
      ];
    }
  } catch (err) {
    if (err instanceof ChatHttpError) {
      throw err;
    }
    const formatted = formatGeminiError(err);
    throw new ChatHttpError(formatted.status, formatted.message);
  }

  if (!finalReplyText) {
    finalReplyText =
      actionSummary.length > 0
        ? `Done! ${actionSummary.join('. ')}.`
        : 'How can I help you explore our menu or build your order today?';
  }

  const suggestedItems = Array.from(suggestedIds)
    .map((id) => MENU_ITEMS.find((m) => m.id === id))
    .filter(Boolean);

  return {
    reply: finalReplyText,
    actions: clientActions,
    suggestedItems,
    actionSummary,
  };
}
