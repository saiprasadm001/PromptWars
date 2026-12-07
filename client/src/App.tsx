import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AISource,
  AuthUser,
  Campaign,
  CustomerSegment,
  OfferAudit,
  StrategyResponse,
  WorkspaceSnapshot,
} from '../../shared/types.js';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { JourneyRail, type WorkflowStageId } from './components/JourneyRail';
import { fetchAuthMe, logoutBusiness } from './services/authClient';
import {
  FirebaseLiveRepository,
  isFirebaseConfigured,
  signOutLive,
  subscribeToAuth,
} from './services/firebase';
import {
  type BusinessProfileDraft,
  type CreateCampaignDraft,
  type LogRedemptionDraft,
  type WorkspaceRepository,
  localDemoRepository,
} from './services/repository';
import { LaunchStage } from './stages/LaunchStage';
import { LedgerStage } from './stages/LedgerStage';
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

const DEMO_SESSION_FLAG = 'mm_demo_mode_active';

export function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [demoActive, setDemoActive] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEMO_SESSION_FLAG) === 'true';
    } catch {
      return false;
    }
  });

  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [activeStage, setActiveStage] = useState<WorkflowStageId>('profile');
  const [strategy, setStrategy] = useState<StrategyResponse | null>(null);
  const [launchDraft, setLaunchDraft] = useState<LaunchCampaignDraft | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToAuth((user) => {
      setFirebaseUser(user);
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetchAuthMe()
      .then((res) => {
        if (!active) return;
        setAuthUser(res.authenticated ? res.user : null);
      })
      .catch(() => {
        if (!active) return;
        setAuthUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const repository: WorkspaceRepository = useMemo(() => {
    if (isFirebaseConfigured && firebaseUser) {
      return new FirebaseLiveRepository(firebaseUser.uid);
    }
    return localDemoRepository;
  }, [firebaseUser]);

  const isEnteredApp = Boolean(authUser || firebaseUser || demoActive);

  const loadWorkspace = useCallback(async () => {
    if (!authChecked) return;
    if (!isEnteredApp) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const snapshot = await repository.loadWorkspace();
      setWorkspace(snapshot);
      setSelectedCampaignId(snapshot.campaigns[0]?.id ?? null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [authChecked, isEnteredApp, repository]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveBusiness = async (draft: BusinessProfileDraft) => {
    const saved = await repository.saveBusiness(draft);
    setWorkspace((prev) => (prev ? { ...prev, business: saved } : prev));
    if (authUser) {
      setAuthUser((prev) => (prev ? { ...prev, businessName: saved.name } : prev));
    }
  };

  const handleActivateCampaign = async (campaignDraft: CreateCampaignDraft) => {
    const created = await repository.createCampaign(campaignDraft);
    setWorkspace((prev) =>
      prev ? { ...prev, campaigns: [created, ...prev.campaigns] } : prev
    );
    setSelectedCampaignId(created.id);
    setActiveStage('ledger');
  };

  const handleUpdateCampaign = async (
    campaignId: string,
    patch: Partial<{
      status: Campaign['status'];
      adSpend: number;
      latestOptimization: Campaign['latestOptimization'];
    }>
  ) => {
    const updated = await repository.updateCampaign(campaignId, patch);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            campaigns: prev.campaigns.map((c) => (c.id === campaignId ? updated : c)),
          }
        : prev
    );
  };

  const handleLogRedemption = async (draft: LogRedemptionDraft) => {
    const created = await repository.logRedemption(draft);
    setWorkspace((prev) =>
      prev ? { ...prev, redemptions: [created, ...prev.redemptions] } : prev
    );
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const fresh = await repository.resetDemo();
      setWorkspace(fresh);
      setStrategy(null);
      setLaunchDraft(null);
      setSelectedCampaignId(fresh.campaigns[0]?.id ?? null);
      setActiveStage('profile');
    } finally {
      setResetting(false);
    }
  };

  const handleAuthenticated = (user: AuthUser) => {
    try {
      sessionStorage.removeItem(DEMO_SESSION_FLAG);
    } catch {
      // ignore storage restrictions
    }
    setDemoActive(false);
    setStrategy(null);
    setLaunchDraft(null);
    setSelectedCampaignId(null);
    setActiveStage('profile');
    setAuthUser(user);
  };

  const handleTryDemo = () => {
    try {
      sessionStorage.setItem(DEMO_SESSION_FLAG, 'true');
    } catch {
      // ignore storage restrictions
    }
    setStrategy(null);
    setLaunchDraft(null);
    setSelectedCampaignId(null);
    setActiveStage('profile');
    setDemoActive(true);
  };

  const handleOpenAuth = () => {
    try {
      sessionStorage.removeItem(DEMO_SESSION_FLAG);
    } catch {
      // ignore storage restrictions
    }
    setDemoActive(false);
    setWorkspace(null);
  };

  const handleLogout = async () => {
    await logoutBusiness().catch(() => {});
    try {
      sessionStorage.removeItem(DEMO_SESSION_FLAG);
    } catch {
      // ignore storage restrictions
    }
    setAuthUser(null);
    setDemoActive(false);
    setWorkspace(null);
    setStrategy(null);
    setLaunchDraft(null);
    setSelectedCampaignId(null);
    setActiveStage('profile');
  };

  const authSlot =
    isFirebaseConfigured && firebaseUser ? (
      <button
        type="button"
        onClick={() => void signOutLive()}
        className="btn-secondary px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Sign Out</span>
      </button>
    ) : null;

  if (!authChecked || (isEnteredApp && loading && !workspace)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: 'var(--mm-canvas)' }}>
        <div className="ledger-card p-6 max-w-sm w-full text-center space-y-2">
          <div className="font-display text-lg font-semibold">Opening Merchant Ledger…</div>
          <p className="text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
            Checking your shop session and loading your ledger.
          </p>
        </div>
      </div>
    );
  }

  if (!isEnteredApp) {
    return <AuthScreen onAuthenticated={handleAuthenticated} onTryDemo={handleTryDemo} />;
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
      authUser={authUser}
      onResetDemo={handleResetDemo}
      onOpenAuth={handleOpenAuth}
      onLogout={() => void handleLogout()}
      resetting={resetting}
      authSlot={authSlot}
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
        <LedgerStage
          business={workspace.business}
          campaigns={workspace.campaigns}
          redemptions={workspace.redemptions}
          selectedCampaignId={selectedCampaignId}
          onSelectCampaign={setSelectedCampaignId}
          onLogRedemption={handleLogRedemption}
          onUpdateCampaign={handleUpdateCampaign}
          onLaunchV2Campaign={(v2Draft) => {
            setLaunchDraft(v2Draft);
            setActiveStage('launch');
          }}
        />
      )}
    </AppShell>
  );
}

export default App;
