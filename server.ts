import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_TEXT_LENGTH = 25000;
const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB raw

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Server-side AI menu import via Gemini
  app.post('/api/import-menu-ai', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'La clave de Gemini API no está configurada en el servidor. Configurala en los secretos del proyecto para usar la importación con IA.',
        });
        return;
      }

      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const rawImageBase64 =
        typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      const rawMimeType =
        typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType.trim() : '';

      if (!rawText && !rawImageBase64) {
        res.status(400).json({
          error: 'Pegá el texto de tu menú o subí una foto para analizar.',
        });
        return;
      }

      if (rawText.length > MAX_TEXT_LENGTH) {
        res.status(400).json({
          error: 'El texto del menú es demasiado largo (máximo 25.000 caracteres).',
        });
        return;
      }

      if (rawImageBase64) {
        if (!ALLOWED_IMAGE_MIMES.has(rawMimeType)) {
          res.status(400).json({
            error: 'Formato de imagen no soportado. Usá JPG, PNG o WebP.',
          });
          return;
        }
        if (rawImageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
          res.status(400).json({
            error: 'La imagen es demasiado grande. Máximo 5 MB.',
          });
          return;
        }
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const systemPrompt = `Sos un asistente experto en gastronomía de Paraguay para la plataforma Tembiú.
Tu tarea es extraer categorías, productos, descripciones cortas y precios en GUARANÍES (números enteros, sin decimales ni puntos; ej. "45.000" o "45 mil" = 45000) a partir del menú proporcionado (texto y/o foto).
Reglas:
- Agrupá los productos en categorías lógicas en español (ej. "Hamburguesas", "Pizzas", "Empanadas", "Bebidas", "Postres"). Si no hay categorías explícitas, creá las que correspondan.
- Todos los precios deben ser enteros en guaraníes (priceGs). Si un producto no tiene precio claro, poné 0 para que el dueño lo complete en la revisión.
- Asigná un emoji apropiado por producto (ej. "🍔", "🍕", "🥟", "🥤", "🍟", "🥩", "🥗", "🍰").
- Si un plato parece picante o vegetariano, incluí "Picante" o "Vegetariano" en tags.
- Redactá descripciones claras y breves en español de Paraguay.`;

      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [{ text: systemPrompt }];

      if (rawText) {
        parts.push({ text: `MENÚ EN TEXTO:\n${rawText}` });
      }

      if (rawImageBase64 && rawMimeType) {
        const cleanedBase64 = rawImageBase64.replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            data: cleanedBase64,
            mimeType: rawMimeType,
          },
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              categories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    products: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          description: { type: Type.STRING },
                          priceGs: { type: Type.INTEGER },
                          emoji: { type: Type.STRING },
                          tags: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                        },
                        required: ['name', 'priceGs'],
                      },
                    },
                  },
                  required: ['name', 'products'],
                },
              },
            },
            required: ['categories'],
          },
        },
      });

      const responseText = response.text;
      if (!responseText) {
        res.status(502).json({
          error: 'No se pudo obtener una respuesta válida del modelo de IA.',
        });
        return;
      }

      const parsed = JSON.parse(responseText) as {
        categories?: Array<{
          name?: string;
          products?: Array<{
            name?: string;
            description?: string;
            priceGs?: number;
            emoji?: string;
            tags?: string[];
          }>;
        }>;
      };

      const validTags = new Set(['Picante', 'Vegetariano', 'Nuevo']);
      const categories = (parsed.categories ?? [])
        .map((cat) => ({
          name: String(cat.name ?? '').trim() || 'Menú general',
          products: (cat.products ?? [])
            .map((prod) => ({
              name: String(prod.name ?? '').trim(),
              description: String(prod.description ?? '').trim(),
              priceGs: Math.max(0, Math.round(Number(prod.priceGs) || 0)),
              emoji: String(prod.emoji ?? '').trim() || '🍽️',
              tags: Array.isArray(prod.tags)
                ? prod.tags.filter((t): t is 'Picante' | 'Vegetariano' | 'Nuevo' =>
                    validTags.has(String(t))
                  )
                : [],
            }))
            .filter((p) => p.name.length > 0),
        }))
        .filter((c) => c.products.length > 0);

      res.json({ categories });
    } catch (err) {
      console.error('Error en /api/import-menu-ai:', err);
      res.status(500).json({
        error:
          'Hubo un error al analizar el menú con IA. Revisá tu conexión o intentá de nuevo.',
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  let viteServer: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tembiú server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      Promise.resolve(viteServer?.close())
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Tembiú server:', err);
  process.exit(1);
});
