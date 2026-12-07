import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { auditOffer, computeRedemptionProfit } from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  Redemption,
  WorkspaceSnapshot,
} from '../../../shared/types.js';
import { createDemoSeed } from './demoSeed.js';

const DEFAULT_STORE_PATH =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), 'marketmate-local-store.json')
    : path.resolve(process.cwd(), 'server/data/local-store.json');

export function resolveStorePath(): string {
  return process.env.MARKETMATE_STORE_PATH
    ? path.resolve(process.env.MARKETMATE_STORE_PATH)
    : DEFAULT_STORE_PATH;
}

export interface StoredUser {
  id: string;
  email: string;
  businessName: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface WorkspaceData {
  business: BusinessProfile;
  campaigns: Campaign[];
  redemptions: Redemption[];
}

interface LocalStoreFile {
  users: StoredUser[];
  workspacesByUserId: Record<string, WorkspaceData>;
  demoWorkspace: WorkspaceData;
}

// Serialize concurrent writes so atomic rename never races under rapid user edits.
let writeQueue: Promise<void> = Promise.resolve();

async function writeAtomic(filePath: string, data: LocalStoreFile): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, filePath);
}

function enqueueWrite(filePath: string, data: LocalStoreFile): Promise<void> {
  writeQueue = writeQueue.then(() => writeAtomic(filePath, data));
  return writeQueue;
}

function createFreshDemoData(): WorkspaceData {
  const seed = createDemoSeed();
  return {
    business: seed.business,
    campaigns: seed.campaigns,
    redemptions: seed.redemptions,
  };
}

function createStarterAccountWorkspace(userId: string, businessName: string): WorkspaceData {
  const now = new Date().toISOString();
  return {
    business: {
      id: `biz-${userId}`,
      name: businessName,
      category: 'Local Shop',
      location: 'Your Neighborhood',
      slowHours: 'Tue–Thu, 2:00 PM – 5:00 PM',
      currency: 'INR',
      language: 'English',
      brandTone: 'Warm & Local',
      monthlyBudget: 1500,
      products: [
        {
          id: 'prod-starter-1',
          name: 'Signature Item',
          sellingPrice: 200,
          unitCost: 80,
          category: 'Popular',
        },
      ],
      updatedAt: now,
    },
    campaigns: [],
    redemptions: [],
  };
}

async function readStoreFile(): Promise<LocalStoreFile> {
  const filePath = resolveStorePath();
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    // Handle multi-tenant format
    if (
      parsed &&
      Array.isArray(parsed.users) &&
      parsed.workspacesByUserId &&
      typeof parsed.workspacesByUserId === 'object' &&
      parsed.demoWorkspace &&
      typeof parsed.demoWorkspace === 'object'
    ) {
      return parsed as unknown as LocalStoreFile;
    }

    // Migrate legacy single-workspace format seamlessly into demoWorkspace
    if (
      parsed &&
      parsed.business &&
      Array.isArray(parsed.campaigns) &&
      Array.isArray(parsed.redemptions)
    ) {
      const migrated: LocalStoreFile = {
        users: [],
        workspacesByUserId: {},
        demoWorkspace: {
          business: parsed.business as BusinessProfile,
          campaigns: parsed.campaigns as Campaign[],
          redemptions: parsed.redemptions as Redemption[],
        },
      };
      await enqueueWrite(filePath, migrated);
      return migrated;
    }

    throw new Error('Malformed store structure');
  } catch {
    const initialized: LocalStoreFile = {
      users: [],
      workspacesByUserId: {},
      demoWorkspace: createFreshDemoData(),
    };
    await enqueueWrite(filePath, initialized);
    return initialized;
  }
}

function getWorkspaceSlice(store: LocalStoreFile, userId?: string | null): WorkspaceData {
  if (userId) {
    const existing = store.workspacesByUserId[userId];
    if (existing) {
      return existing;
    }
    const user = store.users.find((u) => u.id === userId);
    const created = createStarterAccountWorkspace(userId, user?.businessName ?? 'My Business');
    store.workspacesByUserId[userId] = created;
    return created;
  }
  return store.demoWorkspace;
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  const store = await readStoreFile();
  return store.users.find((u) => u.email === normalized) ?? null;
}

export async function findUserById(userId: string): Promise<StoredUser | null> {
  const store = await readStoreFile();
  return store.users.find((u) => u.id === userId) ?? null;
}

export async function createAccountUserAndWorkspace(input: {
  businessName: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
}): Promise<StoredUser | null> {
  const store = await readStoreFile();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (store.users.some((u) => u.email === normalizedEmail)) {
    return null;
  }

  const userId = `usr-${crypto.randomUUID()}`;
  const user: StoredUser = {
    id: userId,
    email: normalizedEmail,
    businessName: input.businessName.trim(),
    passwordSalt: input.passwordSalt,
    passwordHash: input.passwordHash,
    createdAt: new Date().toISOString(),
  };

  const nextStore: LocalStoreFile = {
    ...store,
    users: [...store.users, user],
    workspacesByUserId: {
      ...store.workspacesByUserId,
      [userId]: createStarterAccountWorkspace(userId, user.businessName),
    },
  };

  await enqueueWrite(resolveStorePath(), nextStore);
  return user;
}

export async function readWorkspace(userId?: string | null): Promise<WorkspaceSnapshot> {
  const store = await readStoreFile();
  const slice = getWorkspaceSlice(store, userId);
  return {
    dataMode: userId ? 'account' : 'demo',
    business: slice.business,
    campaigns: slice.campaigns,
    redemptions: slice.redemptions,
  };
}

export async function saveBusinessProfile(
  input: Omit<BusinessProfile, 'id' | 'updatedAt'> & { id?: string },
  userId?: string | null
): Promise<BusinessProfile> {
  const store = await readStoreFile();
  const slice = getWorkspaceSlice(store, userId);
  const updatedBusiness: BusinessProfile = {
    ...input,
    id: input.id || slice.business.id || (userId ? `biz-${userId}` : 'biz-local'),
    updatedAt: new Date().toISOString(),
  };

  const updatedSlice: WorkspaceData = {
    ...slice,
    business: updatedBusiness,
  };

  const nextStore: LocalStoreFile = userId
    ? {
        ...store,
        users: store.users.map((u) =>
          u.id === userId ? { ...u, businessName: updatedBusiness.name } : u
        ),
        workspacesByUserId: {
          ...store.workspacesByUserId,
          [userId]: updatedSlice,
        },
      }
    : {
        ...store,
        demoWorkspace: updatedSlice,
      };

  await enqueueWrite(resolveStorePath(), nextStore);
  return updatedBusiness;
}

export async function createLocalCampaign(
  input: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt' | 'latestOptimization'> & { id?: string },
  userId?: string | null
): Promise<Campaign> {
  const store = await readStoreFile();
  const slice = getWorkspaceSlice(store, userId);
  const now = new Date().toISOString();
  const targetProduct =
    slice.business.products.find((p) => p.id === input.offer.targetProductId) ??
    slice.business.products[0];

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

  const updatedSlice: WorkspaceData = {
    ...slice,
    campaigns: [newCampaign, ...slice.campaigns],
  };

  const nextStore: LocalStoreFile = userId
    ? {
        ...store,
        workspacesByUserId: { ...store.workspacesByUserId, [userId]: updatedSlice },
      }
    : { ...store, demoWorkspace: updatedSlice };

  await enqueueWrite(resolveStorePath(), nextStore);
  return newCampaign;
}

export async function patchLocalCampaign(
  campaignId: string,
  patch: Partial<Pick<Campaign, 'status' | 'adSpend' | 'reportedReach' | 'latestOptimization' | 'promoContent'>>,
  userId?: string | null
): Promise<Campaign | null> {
  const store = await readStoreFile();
  const slice = getWorkspaceSlice(store, userId);
  const index = slice.campaigns.findIndex((c) => c.id === campaignId);
  if (index === -1) {
    return null;
  }

  const existing = slice.campaigns[index];
  const nextAdSpend = patch.adSpend !== undefined ? patch.adSpend : existing.adSpend;
  const targetProduct =
    slice.business.products.find((p) => p.id === existing.offer.targetProductId) ??
    slice.business.products[0];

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

  const campaigns = [...slice.campaigns];
  campaigns[index] = updated;
  const updatedSlice: WorkspaceData = { ...slice, campaigns };

  const nextStore: LocalStoreFile = userId
    ? {
        ...store,
        workspacesByUserId: { ...store.workspacesByUserId, [userId]: updatedSlice },
      }
    : { ...store, demoWorkspace: updatedSlice };

  await enqueueWrite(resolveStorePath(), nextStore);
  return updated;
}

export async function logLocalRedemption(
  input: {
    campaignId: string;
    orderValue: number;
    channel: Redemption['channel'];
    note?: string;
  },
  userId?: string | null
): Promise<Redemption | null> {
  const store = await readStoreFile();
  const slice = getWorkspaceSlice(store, userId);
  const campaign = slice.campaigns.find((c) => c.id === input.campaignId);
  if (!campaign) {
    return null;
  }

  const math = computeRedemptionProfit(input.orderValue, campaign, slice.business.products);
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

  const updatedSlice: WorkspaceData = {
    ...slice,
    redemptions: [redemption, ...slice.redemptions],
  };

  const nextStore: LocalStoreFile = userId
    ? {
        ...store,
        workspacesByUserId: { ...store.workspacesByUserId, [userId]: updatedSlice },
      }
    : { ...store, demoWorkspace: updatedSlice };

  await enqueueWrite(resolveStorePath(), nextStore);
  return redemption;
}

export async function resetWorkspace(): Promise<WorkspaceSnapshot> {
  const store = await readStoreFile();
  const freshDemo = createFreshDemoData();
  await enqueueWrite(resolveStorePath(), {
    ...store,
    demoWorkspace: freshDemo,
  });
  return {
    dataMode: 'demo',
    ...freshDemo,
  };
}
