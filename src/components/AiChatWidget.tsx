import { useEffect, useRef, useState } from 'react';
import {
  Check,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Utensils,
  X,
} from 'lucide-react';
import type {
  CartItem,
  CategoryFilter,
  ChatMessage,
  ClientAction,
  MenuItem,
} from '../types';

interface AiChatWidgetProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  cart: CartItem[];
  activeCategory: CategoryFilter;
  onExecuteActions: (actions: ClientAction[]) => void;
  onAddToCart: (item: MenuItem) => void;
  onSelectDish: (item: MenuItem) => void;
}

const STARTER_PROMPTS = [
  'Show me breakfast options',
  'What is vegetarian or vegan?',
  'Recommend a main meal and a drink',
  'Add a Smoky Burger and open cart',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Welcome to Big Jojo's Eatery. Ask me for meal recommendations, dietary details, or tell me what you would like to order and I can add it to your cart or place the order for you.",
};

export function AiChatWidget({
  isOpen,
  onToggle,
  cart,
  activeCategory,
  onExecuteActions,
  onAddToCart,
  onSelectDish,
}: AiChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggle(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onToggle]);

  const sendMessage = async (rawText: string, isRetry = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    setLastFailedPrompt(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

      const historyForApi = (
        isRetry
          ? messages.filter((m) => !m.isError)
          : [...messages.filter((m) => !m.isError), userMsg]
      ).filter((m) => m.id !== 'welcome');

      if (!isRetry) {
        setMessages((prev) => [...prev.filter((m) => !m.isError), userMsg]);
        setInput('');
      } else {
        setMessages((prev) => prev.filter((m) => !m.isError));
      }

      setIsLoading(true);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi.map((m) => ({ role: m.role, text: m.text })),
            cart: cart.map((c) => ({
              item: { id: c.item.id },
              quantity: c.quantity,
              notes: c.notes,
            })),
            activeCategory,
          }),
        });

        const rawResponseText = await response.text();
        let data: {
          reply?: string;
          actions?: ClientAction[];
          suggestedItems?: MenuItem[];
          actionSummary?: string[];
          error?: string;
        } = {};

        try {
          data = rawResponseText ? JSON.parse(rawResponseText) : {};
        } catch {
          if (!response.ok) {
            throw new Error(
              `Assistant request failed (HTTP ${response.status}). Please try again.`
            );
          }
          throw new Error('Received an unexpected response from the server.');
        }

        if (!response.ok) {
          throw new Error(data.error || 'Unable to reach the assistant.');
        }

      if (Array.isArray(data.actions) && data.actions.length > 0) {
        onExecuteActions(data.actions);
      }

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text:
          data.reply ||
          'I have updated that for you. Let me know if you need anything else.',
        suggestedItems: data.suggestedItems,
        actionSummary: data.actionSummary,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const errorText =
        err instanceof Error
          ? err.message
          : 'Connection issue. Please try again.';
      setLastFailedPrompt(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: errorText,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_MESSAGE]);
    setLastFailedPrompt(null);
    setInput('');
  };

  const handleQuickAdd = (item: MenuItem) => {
    onAddToCart(item);
    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => onToggle(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-zinc-900 hover:bg-red-700 text-white text-sm font-medium shadow-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
      >
        <MessageSquare className="w-4 h-4" aria-hidden="true" />
        <span className="whitespace-nowrap">Ask Menu Assistant</span>
      </button>
    );
  }

  return (
    <section
      aria-label="Big Jojo's Eatery Assistant"
      className="fixed bottom-4 right-4 z-40 w-[390px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100dvh-5rem)] bg-white border border-zinc-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3.5 bg-zinc-900 text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/aistudio/image_712b5e8a.png"
            alt="Big Jojo's Eatery logo"
            className="w-8 h-8 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-tight truncate">
              Big Jojo&apos;s Assistant
            </h2>
            <p className="text-xs text-zinc-300 truncate">
              Find dishes, recommendations & ordering
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleReset}
            title="New conversation"
            aria-label="Reset conversation"
            className="w-8 h-8 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggle(false)}
            aria-label="Close assistant"
            className="w-8 h-8 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-50"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-zinc-900 text-white rounded-br-sm'
                  : msg.isError
                    ? 'bg-red-50 border border-red-200 text-red-900 rounded-bl-sm'
                    : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm'
              }`}
            >
              <p className="whitespace-pre-line">
                {msg.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                  part.startsWith('**') && part.endsWith('**') ? (
                    <strong key={idx} className="font-semibold">
                      {part.slice(2, -2)}
                    </strong>
                  ) : (
                    part
                  )
                )}
              </p>

              {msg.isError && lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => void sendMessage(lastFailedPrompt, true)}
                  className="mt-2 text-xs font-semibold text-red-700 underline underline-offset-2 cursor-pointer"
                >
                  Retry request
                </button>
              )}

              {msg.actionSummary && msg.actionSummary.length > 0 && (
                <div className="mt-2 pt-2 border-t border-zinc-200/80 space-y-1">
                  {msg.actionSummary.map((line, i) => (
                    <p
                      key={i}
                      className="text-xs font-medium text-emerald-700 flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{line}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            {msg.suggestedItems && msg.suggestedItems.length > 0 && (
              <div className="mt-2 w-[88%] space-y-2">
                {msg.suggestedItems.map((dish) => {
                  const wasJustAdded = justAddedId === dish.id;
                  return (
                    <div
                      key={dish.id}
                      className="bg-white border border-zinc-200 rounded-xl p-2.5 flex items-center gap-2.5"
                    >
                      {dish.image ? (
                        <img
                          src={dish.image}
                          alt={dish.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover bg-zinc-100 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-500 shrink-0">
                          <Utensils className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectDish(dish)}
                          className="text-left text-xs font-semibold text-zinc-900 hover:text-red-700 truncate block w-full cursor-pointer"
                        >
                          {dish.name}
                        </button>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {dish.category} · ${dish.price.toFixed(2)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickAdd(dish)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                          wasJustAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-red-700 hover:bg-red-800 text-white'
                        }`}
                      >
                        {wasJustAdded ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {messages.length === 1 && !isLoading && (
          <div className="pt-1 flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="text-left text-xs px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:border-red-700 hover:text-red-700 text-zinc-700 transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {isLoading && (
          <div className="flex items-start">
            <div className="bg-white border border-zinc-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-zinc-500">
              Checking menu & updating...
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for a meal, filter, or order..."
          disabled={isLoading}
          className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-zinc-300 bg-zinc-50 focus:bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          aria-label="Send message"
          className="w-9 h-9 rounded-lg bg-red-700 hover:bg-red-800 disabled:bg-zinc-300 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
}
