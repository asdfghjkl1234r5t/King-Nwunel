import type { IncomingMessage, ServerResponse } from 'node:http';
import { RESTAURANT_INFO } from '../src/data/menu.ts';

export default function handler(
  req: IncomingMessage & { method?: string },
  res: ServerResponse
) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ status: 'ok', restaurant: RESTAURANT_INFO.name }));
}
