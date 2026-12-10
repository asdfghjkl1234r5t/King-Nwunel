import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { RESTAURANT_INFO } from './src/data/menu.ts';
import {
  ChatHttpError,
  processChatRequest,
  type ChatRequestBody,
} from './src/server/chatHandler.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', restaurant: RESTAURANT_INFO.name });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const result = await processChatRequest((req.body ?? {}) as ChatRequestBody);
      res.json(result);
    } catch (err: unknown) {
      console.error('Gemini chat error:', err);
      if (err instanceof ChatHttpError) {
        res.status(err.statusCode).json({ error: err.message });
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
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Big Jojo's Eatery server listening on http://localhost:${PORT}`);
  });
}

startServer();
