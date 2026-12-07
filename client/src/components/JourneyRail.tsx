import { Check } from 'lucide-react';

export type WorkflowStageId = 'profile' | 'strategy' | 'launch' | 'ledger';

export interface StageDefinition {
  id: WorkflowStageId;
  num: string;
  label: string;
  subtitle: string;
}

export const WORKFLOW_STAGES: StageDefinition[] = [
  { id: 'profile', num: '01', label: 'Shop & Margins', subtitle: 'Catalog & unit costs' },
  { id: 'strategy', num: '02', label: 'Strategy & Offers', subtitle: 'Cohorts & profit math' },
  { id: 'launch', num: '03', label: 'Launch Studio', subtitle: 'Coupons & local copy' },
  { id: 'ledger', num: '04', label: 'Ledger & Improve', subtitle: 'Redemptions & v2 loop' },
];

interface JourneyRailProps {
  activeStage: WorkflowStageId;
  onSelectStage: (stage: WorkflowStageId) => void;
  hasStrategy: boolean;
  activeCampaignCount: number;
}

export function JourneyRail({
  activeStage,
  onSelectStage,
  hasStrategy,
  activeCampaignCount,
}: JourneyRailProps) {
  const activeIdx = WORKFLOW_STAGES.findIndex((s) => s.id === activeStage);

  return (
    <nav aria-label="Marketing workflow stages" className="mb-6 sm:mb-8">
      <ol className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isCurrent = stage.id === activeStage;
          const isDone =
            (stage.id === 'profile' && activeIdx > 0) ||
            (stage.id === 'strategy' && hasStrategy && activeIdx > 1) ||
            (stage.id === 'launch' && activeCampaignCount > 0 && activeIdx > 2);

          return (
            <li key={stage.id}>
              <button
                type="button"
                onClick={() => onSelectStage(stage.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className="w-full text-left p-3 sm:p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3"
                style={{
                  backgroundColor: isCurrent ? '#FFFFFF' : 'rgba(255, 255, 255, 0.55)',
                  borderColor: isCurrent ? 'var(--mm-accent)' : 'var(--mm-border)',
                  boxShadow: isCurrent ? '0 2px 10px rgba(27, 77, 62, 0.08)' : 'none',
                }}
              >
                <span
                  className="font-mono-tabular text-xs font-semibold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={
                    isCurrent
                      ? { backgroundColor: 'var(--mm-accent)', color: '#FFFFFF' }
                      : isDone
                        ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                        : { backgroundColor: 'var(--mm-panel)', color: 'var(--mm-ink-secondary)' }
                  }
                >
                  {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : stage.num}
                </span>
                <div className="min-w-0">
                  <div
                    className="text-sm font-semibold leading-tight"
                    style={{ color: isCurrent ? 'var(--mm-accent)' : 'var(--mm-ink)' }}
                  >
                    {stage.label}
                  </div>
                  <div
                    className="text-xs mt-0.5 truncate"
                    style={{ color: 'var(--mm-ink-secondary)' }}
                  >
                    {stage.subtitle}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
