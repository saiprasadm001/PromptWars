import { useCallback, useEffect, useState } from 'react';
import type {
  AISource,
  CustomerSegment,
  OfferAudit,
  StrategyResponse,
  WorkspaceSnapshot,
} from '../../shared/types.js';
import { AppShell } from './components/AppShell';
import { JourneyRail, type WorkflowStageId } from './components/JourneyRail';
import {
  type BusinessProfileDraft,
  type CreateCampaignDraft,
  localDemoRepository,
} from './services/repository';
import { LaunchStage } from './stages/LaunchStage';
import { ProfileStage } from './stages/ProfileStage';
import { StrategyStage } from './stages/StrategyStage';

export interface LaunchCampaignDraft {
  version: number;
  parentCampaignId: string | null;
  title: string;
  goal: string;
  targetSegment: CustomerSegment;
  offer: OfferAudit;
  adSpend: number;
  aiSource: AISource;
}

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [activeStage, setActiveStage] = useState<WorkflowStageId>('profile');
  const [strategy, setStrategy] = useState<StrategyResponse | null>(null);
  const [launchDraft, setLaunchDraft] = useState<LaunchCampaignDraft | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const snapshot = await localDemoRepository.loadWorkspace();
      setWorkspace(snapshot);
      if (snapshot.campaigns[0]) {
        setSelectedCampaignId((prev) => prev ?? snapshot.campaigns[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveBusiness = async (draft: BusinessProfileDraft) => {
    const saved = await localDemoRepository.saveBusiness(draft);
    setWorkspace((prev) => (prev ? { ...prev, business: saved } : prev));
  };

  const handleActivateCampaign = async (campaignDraft: CreateCampaignDraft) => {
    const created = await localDemoRepository.createCampaign(campaignDraft);
    setWorkspace((prev) =>
      prev ? { ...prev, campaigns: [created, ...prev.campaigns] } : prev
    );
    setSelectedCampaignId(created.id);
    setActiveStage('ledger');
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const fresh = await localDemoRepository.resetDemo();
      setWorkspace(fresh);
      setStrategy(null);
      setLaunchDraft(null);
      setSelectedCampaignId(fresh.campaigns[0]?.id ?? null);
      setActiveStage('profile');
    } finally {
      setResetting(false);
    }
  };

  if (loading && !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: 'var(--mm-canvas)' }}>
        <div className="ledger-card p-6 max-w-sm w-full text-center space-y-2">
          <div className="font-display text-lg font-semibold">Opening Merchant Ledger…</div>
          <p className="text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
            Loading your shop catalog, active coupons, and redemption ledger.
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: 'var(--mm-canvas)' }}>
        <div className="ledger-card p-6 max-w-md w-full space-y-4">
          <h1 className="font-display text-xl font-semibold">Unable to Reach Local Server</h1>
          <p className="text-sm" style={{ color: 'var(--mm-danger-ink)' }}>
            {loadError || 'Workspace failed to initialize.'}
          </p>
          <button type="button" onClick={loadWorkspace} className="btn-primary px-4 py-2 text-sm cursor-pointer">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      dataMode={workspace.dataMode}
      businessName={workspace.business.name}
      onResetDemo={handleResetDemo}
      resetting={resetting}
    >
      <JourneyRail
        activeStage={activeStage}
        onSelectStage={setActiveStage}
        hasStrategy={Boolean(strategy)}
        activeCampaignCount={workspace.campaigns.length}
      />

      {activeStage === 'profile' && (
        <ProfileStage
          business={workspace.business}
          onSave={handleSaveBusiness}
          onProceedToStrategy={() => setActiveStage('strategy')}
        />
      )}

      {activeStage === 'strategy' && (
        <StrategyStage
          business={workspace.business}
          strategy={strategy}
          onStrategyLoaded={setStrategy}
          onLaunchCampaignDraft={(draft) => {
            setLaunchDraft({
              version: 1,
              parentCampaignId: null,
              ...draft,
            });
            setActiveStage('launch');
          }}
        />
      )}

      {activeStage === 'launch' && (
        <LaunchStage
          business={workspace.business}
          draft={launchDraft}
          existingCampaigns={workspace.campaigns}
          onActivateCampaign={handleActivateCampaign}
          onSelectExistingForLedger={(id) => {
            setSelectedCampaignId(id);
            setActiveStage('ledger');
          }}
        />
      )}

      {activeStage === 'ledger' && (
        <div className="ledger-card p-6 space-y-2">
          <div className="font-display text-lg font-semibold">
            Ledger &amp; Optimize (Selected Campaign: {selectedCampaignId ?? 'None'})
          </div>
          <p className="text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
            Phase 4 adds the 2-tap Counter Redemption Logger, SVG Profit Chart, and AI v2 Optimizer here.
          </p>
        </div>
      )}
    </AppShell>
  );
}

export default App;
