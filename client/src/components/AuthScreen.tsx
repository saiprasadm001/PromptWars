import { ArrowRight, Lock, Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AuthUser } from '../../../shared/types.js';
import { loginBusiness, registerBusiness } from '../services/authClient.js';
import { isFirebaseConfigured, signInWithGoogleLive } from '../services/firebase.js';

type AuthTab = 'login' | 'register';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
  onTryDemo: () => void;
}

export function AuthScreen({ onAuthenticated, onTryDemo }: AuthScreenProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'register') {
      if (businessName.trim().length < 2) {
        setError('Please enter your business name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const user =
        tab === 'login'
          ? await loginBusiness({ email: email.trim(), password })
          : await registerBusiness({
              businessName: businessName.trim(),
              email: email.trim(),
              password,
            });
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setError(null);
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'var(--mm-canvas)' }}
    >
      <div className="w-full max-w-md space-y-5">
        {/* Editorial Brand Header */}
        <div className="text-center space-y-2">
          <div
            className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--mm-accent)', color: '#FFFFFF' }}
            aria-hidden="true"
          >
            <Store className="w-6 h-6" />
          </div>
          <h1 className="font-display text-3xl font-semibold">MarketMate AI</h1>
          <p className="text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
            Profit-safe offers, posters, and coupon tracking for local shops.
          </p>
        </div>

        {/* Sign In / Create Business Account Card */}
        <main className="ledger-card p-6 space-y-5">
          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-lg border"
            style={{ backgroundColor: 'var(--mm-panel)', borderColor: 'var(--mm-border)' }}
            role="tablist"
            aria-label="Account sign in or create account"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => handleSwitchTab('login')}
              className="py-2 px-3 rounded-md text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              style={
                tab === 'login'
                  ? { backgroundColor: '#FFFFFF', color: 'var(--mm-accent)' }
                  : { color: 'var(--mm-ink-secondary)' }
              }
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => handleSwitchTab('register')}
              className="py-2 px-3 rounded-md text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              style={
                tab === 'register'
                  ? { backgroundColor: '#FFFFFF', color: 'var(--mm-accent)' }
                  : { color: 'var(--mm-ink-secondary)' }
              }
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label htmlFor="auth-business-name" className="block text-xs font-semibold mb-1">
                  Business Name
                </label>
                <input
                  id="auth-business-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="organization"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'auth-form-error' : undefined}
                  className="input-ledger"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Sunny Corner Bakery"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                Business Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'auth-form-error' : undefined}
                className="input-ledger"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourshop.com"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={tab === 'register' ? 8 : 1}
                maxLength={128}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                aria-invalid={Boolean(error)}
                aria-describedby={
                  [
                    tab === 'register' ? 'auth-password-hint' : null,
                    error ? 'auth-form-error' : null,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                className="input-ledger"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              />
              {tab === 'register' && (
                <p id="auth-password-hint" className="text-[11px] mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
                  Use at least 8 characters to keep your shop ledger private.
                </p>
              )}
            </div>

            {error && (
              <div
                id="auth-form-error"
                role="alert"
                className="p-3 rounded-lg text-xs font-medium"
                style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? tab === 'login'
                    ? 'Signing In…'
                    : 'Creating Shop Account…'
                  : tab === 'login'
                    ? 'Sign In to My Shop'
                    : 'Create Business Account'}
              </span>
            </button>
          </form>

          {isFirebaseConfigured && (
            <div className="pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
              <button
                type="button"
                onClick={() => void signInWithGoogleLive()}
                className="btn-secondary w-full py-2.5 px-4 text-xs sm:text-sm cursor-pointer"
              >
                Continue with Google (Cloud Live Mode)
              </button>
            </div>
          )}
        </main>

        {/* 1-Click Demo Shop Entry */}
        <div className="ledger-panel p-4 text-center space-y-2.5">
          <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
            Just exploring? Jump straight into our sample neighborhood bakery.
          </p>
          <button
            type="button"
            onClick={onTryDemo}
            className="btn-secondary w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Try Demo Shop</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
