import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ChatHttpError,
  processChatRequest,
  type ChatRequestBody,
} from '../src/server/chatHandler.ts';

type VercelLikeRequest = IncomingMessage & {
  method?: string;
  body?: unknown;
};

async function readJsonBody(req: VercelLikeRequest): Promise<ChatRequestBody> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as ChatRequestBody;
  }
  if (typeof req.body === 'string') {
    return (req.body ? JSON.parse(req.body) : {}) as ChatRequestBody;
  }
  if (Buffer.isBuffer(req.body)) {
    const text = req.body.toString('utf8');
    return (text ? JSON.parse(text) : {}) as ChatRequestBody;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as ChatRequestBody;
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(
  req: VercelLikeRequest,
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await processChatRequest(body);
    sendJson(res, 200, result);
  } catch (err: unknown) {
    console.error('Vercel /api/chat error:', err);
    if (err instanceof ChatHttpError) {
      sendJson(res, err.statusCode, { error: err.message });
      return;
    }
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to reach the menu assistant right now.';
    const status =
      message.includes('GEMINI_API_KEY') || message.includes('API_KEY_INVALID')
        ? 500
        : 502;
    sendJson(res, status, { error: message });
  }
}
