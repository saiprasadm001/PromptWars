import { Router } from 'express';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const configuredModel = process.env.GEMINI_MODEL?.trim() || null;

  res.status(200).json({
    status: 'ok',
    geminiReady: hasApiKey && Boolean(configuredModel),
    configuredModel: configuredModel ? 'configured' : 'unset',
    storageMode: 'local-json',
    timestamp: new Date().toISOString(),
  });
});
