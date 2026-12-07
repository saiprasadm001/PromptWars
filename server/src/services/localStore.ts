import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditOffer, computeRedemptionProfit } from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  Redemption,
  WorkspaceSnapshot,
} from '../../../shared/types.js';
import { createDemoSeed } from './demoSeed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../data/local-store.json');

export function resolveStorePath(): string {
  return process.env.MARKETMATE_STORE_PATH
    ? path.resolve(process.env.MARKETMATE_STORE_PATH)
    : DEFAULT_STORE_PATH;
}

// Serialize concurrent writes so atomic rename never races under rapid user edits.
let writeQueue: Promise<void> = Promise.resolve();

async function writeAtomic(filePath: string, data: WorkspaceSnapshot): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, filePath);
}

function enqueueWrite(filePath: string, data: WorkspaceSnapshot): Promise<void> {
  writeQueue = writeQueue.then(() => writeAtomic(filePath, data));
  return writeQueue;
}

export async function readWorkspace(): Promise<WorkspaceSnapshot> {
  const filePath = resolveStorePath();
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as WorkspaceSnapshot;
    if (!parsed || !parsed.business || !Array.isArray(parsed.campaigns) || !Array.isArray(parsed.redemptions)) {
      throw new Error('Malformed store structure');
    }
    return { ...parsed, dataMode: 'demo' };
  } catch {
    const seeded = createDemoSeed();
    await enqueueWrite(filePath, seeded);
    return seeded;
  }
}

export async function saveBusinessProfile(
  input: Omit<BusinessProfile, 'id' | 'updatedAt'> & { id?: string }
): Promise<BusinessProfile> {
  const store = await readWorkspace();
  const updatedBusiness: BusinessProfile = {
    ...input,
    id: input.id || store.business.id || 'biz-local',
    updatedAt: new Date().toISOString(),
  };

  const nextStore: WorkspaceSnapshot = {
    ...store,
    business: updatedBusiness,
  };
  await enqueueWrite(resolveStorePath(), nextStore);
  return updatedBusiness;
}

export async function createLocalCampaign(
  input: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt' | 'latestOptimization'> & { id?: string }
): Promise<Campaign> {
  const store = await readWorkspace();
  const now = new Date().toISOString();
  const targetProduct =
    store.business.products.find((p) => p.id === input.offer.targetProductId) ??
    store.business.products[0];

  const reauditedOffer = targetProduct
    ? auditOffer(input.offer, targetProduct, input.adSpend)
    : input.offer;

  const newCampaign: Campaign = {
    ...input,
    id: input.id || `camp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    offer: reauditedOffer,
    latestOptimization: null,
    createdAt: now,
    updatedAt: now,
  };

  const nextStore: WorkspaceSnapshot = {
    ...store,
    campaigns: [newCampaign, ...store.campaigns],
  };
  await enqueueWrite(resolveStorePath(), nextStore);
  return newCampaign;
}

export async function patchLocalCampaign(
  campaignId: string,
  patch: Partial<Pick<Campaign, 'status' | 'adSpend' | 'reportedReach' | 'latestOptimization' | 'promoContent'>>
): Promise<Campaign | null> {
  const store = await readWorkspace();
  const index = store.campaigns.findIndex((c) => c.id === campaignId);
  if (index === -1) {
    return null;
  }

  const existing = store.campaigns[index];
  const nextAdSpend = patch.adSpend !== undefined ? patch.adSpend : existing.adSpend;
  const targetProduct =
    store.business.products.find((p) => p.id === existing.offer.targetProductId) ??
    store.business.products[0];

  const updatedOffer =
    patch.adSpend !== undefined && targetProduct
      ? auditOffer(existing.offer, targetProduct, nextAdSpend)
      : existing.offer;

  const updated: Campaign = {
    ...existing,
    ...patch,
    adSpend: nextAdSpend,
    offer: updatedOffer,
    updatedAt: new Date().toISOString(),
  };

  const campaigns = [...store.campaigns];
  campaigns[index] = updated;

  await enqueueWrite(resolveStorePath(), { ...store, campaigns });
  return updated;
}

export async function logLocalRedemption(input: {
  campaignId: string;
  orderValue: number;
  channel: Redemption['channel'];
  note?: string;
}): Promise<Redemption | null> {
  const store = await readWorkspace();
  const campaign = store.campaigns.find((c) => c.id === input.campaignId);
  if (!campaign) {
    return null;
  }

  const math = computeRedemptionProfit(input.orderValue, campaign, store.business.products);
  const redemption: Redemption = {
    id: `red-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    campaignId: campaign.id,
    couponCode: campaign.offer.couponCode,
    orderValue: Math.round((input.orderValue + Number.EPSILON) * 100) / 100,
    discountAmount: math.discountAmount,
    estimatedUnitCost: math.estimatedUnitCost,
    netProfitContribution: math.netProfitContribution,
    channel: input.channel,
    note: input.note?.trim() || '',
    recordedAt: new Date().toISOString(),
  };

  await enqueueWrite(resolveStorePath(), {
    ...store,
    redemptions: [redemption, ...store.redemptions],
  });
  return redemption;
}

export async function resetWorkspace(): Promise<WorkspaceSnapshot> {
  const fresh = createDemoSeed();
  await enqueueWrite(resolveStorePath(), fresh);
  return fresh;
}
