import { Router } from 'express';
import {
  ContentRequestSchema,
  OptimizeRequestSchema,
  StrategyRequestSchema,
} from '../../../shared/schemas.js';
import type { Campaign, Redemption } from '../../../shared/types.js';
import {
  generateContentWithFallback,
  generateOptimizeWithFallback,
  generateStrategyWithFallback,
} from '../services/geminiClient.js';

export const aiRouter = Router();

aiRouter.post('/strategy', async (req, res, next) => {
  try {
    const parsed = StrategyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid strategy request',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const result = await generateStrategyWithFallback(parsed.data.business, parsed.data.goal);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/content', async (req, res, next) => {
  try {
    const parsed = ContentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid content request',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const result = await generateContentWithFallback(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/optimize', async (req, res, next) => {
  try {
    const parsed = OptimizeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid optimization request',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const campaign: Campaign = {
      ...parsed.data.campaign,
      latestOptimization: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const redemptions: Redemption[] = parsed.data.redemptions.map((r) => ({
      ...r,
      campaignId: campaign.id,
      couponCode: campaign.offer.couponCode,
    }));

    const result = await generateOptimizeWithFallback({
      business: parsed.data.business,
      campaign,
      redemptions,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
