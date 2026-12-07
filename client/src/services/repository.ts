import type {
  BusinessProfile,
  Campaign,
  DataMode,
  OptimizationReport,
  PromoContent,
  Redemption,
  RedemptionChannel,
  WorkspaceSnapshot,
} from '../../../shared/types.js';
import { apiFetch } from './apiClient.js';

export type BusinessProfileDraft = Omit<BusinessProfile, 'updatedAt'>;

export interface CreateCampaignDraft {
  version: number;
  parentCampaignId: string | null;
  title: string;
  status: Campaign['status'];
  goal: string;
  targetSegment: Campaign['targetSegment'];
  offer: Campaign['offer'];
  promoContent: PromoContent;
  adSpend: number;
  reportedReach: number | null;
  aiSource: Campaign['aiSource'];
}

export interface LogRedemptionDraft {
  campaignId: string;
  orderValue: number;
  channel: RedemptionChannel;
  note?: string;
}

export interface WorkspaceRepository {
  readonly mode: DataMode;
  loadWorkspace(): Promise<WorkspaceSnapshot>;
  saveBusiness(profile: BusinessProfileDraft): Promise<BusinessProfile>;
  createCampaign(draft: CreateCampaignDraft): Promise<Campaign>;
  updateCampaign(
    campaignId: string,
    patch: Partial<{
      status: Campaign['status'];
      adSpend: number;
      reportedReach: number | null;
      latestOptimization: OptimizationReport | null;
      promoContent: PromoContent;
    }>
  ): Promise<Campaign>;
  logRedemption(draft: LogRedemptionDraft): Promise<Redemption>;
  resetDemo(): Promise<WorkspaceSnapshot>;
}

export class LocalDemoRepository implements WorkspaceRepository {
  readonly mode: DataMode = 'demo';

  loadWorkspace(): Promise<WorkspaceSnapshot> {
    return apiFetch<WorkspaceSnapshot>('/api/workspace');
  }

  saveBusiness(profile: BusinessProfileDraft): Promise<BusinessProfile> {
    return apiFetch<BusinessProfile>('/api/workspace/business', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
  }

  createCampaign(draft: CreateCampaignDraft): Promise<Campaign> {
    return apiFetch<Campaign>('/api/workspace/campaigns', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  }

  updateCampaign(
    campaignId: string,
    patch: Partial<{
      status: Campaign['status'];
      adSpend: number;
      reportedReach: number | null;
      latestOptimization: OptimizationReport | null;
      promoContent: PromoContent;
    }>
  ): Promise<Campaign> {
    return apiFetch<Campaign>(`/api/workspace/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  logRedemption(draft: LogRedemptionDraft): Promise<Redemption> {
    return apiFetch<Redemption>('/api/workspace/redemptions', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  }

  resetDemo(): Promise<WorkspaceSnapshot> {
    return apiFetch<WorkspaceSnapshot>('/api/workspace/reset', {
      method: 'POST',
    });
  }
}

export const localDemoRepository = new LocalDemoRepository();
