import { RotateCcw, Store, Wifi } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DataMode } from '../../../shared/types.js';

interface AppShellProps {
  dataMode: DataMode;
  businessName: string;
  onResetDemo: () => void;
  resetting?: boolean;
  authSlot?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  dataMode,
  businessName,
  onResetDemo,
  resetting = false,
  authSlot,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--mm-canvas)' }}>
      <a href="#main-content" className="skip-link">
        Skip to main workflow
      </a>

      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'rgba(250, 248, 244, 0.96)',
          backdropFilter: 'blur(8px)',
          borderColor: 'var(--mm-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--mm-accent)', color: '#FFFFFF' }}
              aria-hidden="true"
            >
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg sm:text-xl font-semibold tracking-tight truncate">
                  MarketMate AI
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase shrink-0"
                  style={
                    dataMode === 'live'
                      ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                      : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
                  }
                  aria-label={dataMode === 'live' ? 'Live Cloud Firestore Data' : 'Local Demo Data'}
                >
                  {dataMode === 'live' && <Wifi className="w-3 h-3" aria-hidden="true" />}
                  {dataMode === 'live' ? 'LIVE DATA' : 'DEMO DATA'}
                </span>
              </div>
              <p
                className="text-xs truncate hidden sm:block"
                style={{ color: 'var(--mm-ink-secondary)' }}
              >
                {businessName || 'Neighborhood Merchant Ledger'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dataMode === 'demo' && (
              <button
                type="button"
                onClick={onResetDemo}
                disabled={resetting}
                className="btn-secondary px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                title="Reset local demo workspace to Filter & Crumb Bakehouse sample data"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{resetting ? 'Resetting…' : 'Reset Demo Data'}</span>
              </button>
            )}
            {authSlot}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
