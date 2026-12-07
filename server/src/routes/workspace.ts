import { Router } from 'express';
import {
  BusinessProfileInputSchema,
  CampaignInputSchema,
  CampaignPatchSchema,
  RedemptionInputSchema,
} from '../../../shared/schemas.js';
import {
  createLocalCampaign,
  logLocalRedemption,
  patchLocalCampaign,
  readWorkspace,
  resetWorkspace,
  saveBusinessProfile,
} from '../services/localStore.js';

export const workspaceRouter = Router();

workspaceRouter.get('/', async (_req, res, next) => {
  try {
    const snapshot = await readWorkspace();
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.put('/business', async (req, res, next) => {
  try {
    const parsed = BusinessProfileInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const updated = await saveBusinessProfile(parsed.data);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.post('/campaigns', async (req, res, next) => {
  try {
    const parsed = CampaignInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const created = await createLocalCampaign(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.patch('/campaigns/:id', async (req, res, next) => {
  try {
    const parsed = CampaignPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const updated = await patchLocalCampaign(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.post('/redemptions', async (req, res, next) => {
  try {
    const parsed = RedemptionInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const created = await logLocalRedemption(parsed.data);
    if (!created) {
      res.status(404).json({ error: 'Referenced campaign not found' });
      return;
    }

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.post('/reset', async (_req, res, next) => {
  try {
    const fresh = await resetWorkspace();
    res.json(fresh);
  } catch (err) {
    next(err);
  }
});
