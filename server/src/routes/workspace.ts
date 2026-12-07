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

workspaceRouter.get('/', async (req, res, next) => {
  try {
    const snapshot = await readWorkspace(req.user?.id ?? null);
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

    const updated = await saveBusinessProfile(parsed.data, req.user?.id ?? null);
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

    const created = await createLocalCampaign(parsed.data, req.user?.id ?? null);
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

    const updated = await patchLocalCampaign(req.params.id, parsed.data, req.user?.id ?? null);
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

    const created = await logLocalRedemption(parsed.data, req.user?.id ?? null);
    if (!created) {
      res.status(404).json({ error: 'Referenced campaign not found' });
      return;
    }

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

workspaceRouter.post('/reset', async (req, res, next) => {
  try {
    if (req.user) {
      res.status(403).json({ error: 'Demo reset is only available in Demo Mode' });
      return;
    }
    const fresh = await resetWorkspace();
    res.json(fresh);
  } catch (err) {
    next(err);
  }
});
