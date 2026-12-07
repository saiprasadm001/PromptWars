import { LogIn, LogOut, RotateCcw, ShieldCheck, Store, Wifi } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AuthUser, DataMode } from '../../../shared/types.js';

interface AppShellProps {
  dataMode: DataMode;
  businessName: string;
  authUser: AuthUser | null;
  onResetDemo: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  resetting?: boolean;
  authSlot?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  dataMode,
  businessName,
  authUser,
  onResetDemo,
  onOpenAuth,
  onLogout,
  resetting = false,
  authSlot,
  children,
}: AppShellProps) {
  const modeBadge =
    dataMode === 'live'
      ? {
          bg: 'var(--mm-healthy-bg)',
          ink: 'var(--mm-healthy-ink)',
          icon: <Wifi className="w-3 h-3" aria-hidden="true" />,
          label: 'LIVE DATA',
          aria: 'Live Cloud Firestore Data',
        }
      : dataMode === 'account'
        ? {
            bg: 'var(--mm-healthy-bg)',
            ink: 'var(--mm-healthy-ink)',
            icon: <ShieldCheck className="w-3 h-3" aria-hidden="true" />,
            label: 'MY SHOP',
            aria: 'Private Business Account',
          }
        : {
            bg: 'var(--mm-demo-bg)',
            ink: 'var(--mm-demo-ink)',
            icon: null,
            label: 'DEMO DATA',
            aria: 'Local Demo Data',
          };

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
                  style={{ backgroundColor: modeBadge.bg, color: modeBadge.ink }}
                  aria-label={modeBadge.aria}
                >
                  {modeBadge.icon}
                  {modeBadge.label}
                </span>
              </div>
              <p
                className="text-xs truncate hidden sm:block"
                style={{ color: 'var(--mm-ink-secondary)' }}
              >
                {businessName || 'Neighborhood Merchant Ledger'}
                {dataMode === 'account' && authUser ? ` · ${authUser.email}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dataMode === 'demo' && (
              <>
                <button
                  type="button"
                  onClick={onResetDemo}
                  disabled={resetting}
                  className="btn-secondary px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  title="Reset demo shop back to sample bakery data"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span className="hidden sm:inline">{resetting ? 'Resetting…' : 'Reset Demo'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="btn-primary px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign In / Save My Shop</span>
                </button>
              </>
            )}

            {dataMode === 'account' && (
              <button
                type="button"
                onClick={onLogout}
                className="btn-secondary px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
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
