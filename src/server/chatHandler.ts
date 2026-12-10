import type {
  ClientAction,
  MenuItem,
} from '../types.ts';
import {
  ChatHttpError as CoreChatHttpError,
  processChatRequest as coreProcessChatRequest,
} from './chatCore.mjs';

export const ChatHttpError = CoreChatHttpError;

export interface IncomingChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface IncomingCartItem {
  item: { id: string };
  quantity: number;
  notes?: string;
}

export interface ChatRequestBody {
  messages?: IncomingChatMessage[];
  cart?: IncomingCartItem[];
  activeCategory?: string;
}

export interface ChatResponseBody {
  reply: string;
  actions: ClientAction[];
  suggestedItems: MenuItem[];
  actionSummary: string[];
}

export async function processChatRequest(
  body: ChatRequestBody
): Promise<ChatResponseBody> {
  return (await coreProcessChatRequest(body)) as ChatResponseBody;
}
