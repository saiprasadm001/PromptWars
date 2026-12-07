import { useCallback, useEffect, useState } from 'react';
import type { WorkspaceSnapshot } from '../../shared/types.js';
import { AppShell } from './components/AppShell.js';
import { JourneyRail, type WorkflowStageId } from './components/JourneyRail.js';
import { type BusinessProfileDraft, localDemoRepository } from './services/repository.js';
import { ProfileStage } from './stages/ProfileStage';

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [activeStage, setActiveStage] = useState<WorkflowStageId>('profile');
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const snapshot = await localDemoRepository.loadWorkspace();
      setWorkspace(snapshot);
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

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const fresh = await localDemoRepository.resetDemo();
      setWorkspace(fresh);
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
        hasStrategy={false}
        activeCampaignCount={workspace.campaigns.length}
      />

      {activeStage === 'profile' && (
        <ProfileStage
          business={workspace.business}
          onSave={handleSaveBusiness}
          onProceedToStrategy={() => setActiveStage('strategy')}
        />
      )}

      {activeStage !== 'profile' && (
        <div className="ledger-card p-6 text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
          Stage &ldquo;{activeStage}&rdquo; will be activated in the next phase.
        </div>
      )}
    </AppShell>
  );
}
export default App;
