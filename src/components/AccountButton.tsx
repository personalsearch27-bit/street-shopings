import { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, PackageCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from './AuthContext';
import type { PersistedOrderRecord } from '../lib/firestoreStore';

interface AccountButtonProps {
  recentOrders: readonly PersistedOrderRecord[];
  onRefreshOrders?: () => void;
}

export function AccountButton({
  recentOrders,
  onRefreshOrders,
}: AccountButtonProps) {
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser, clearAuthError } =
    useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  if (!authReady) {
    return null;
  }

  if (!user) {
    return (
      <div className="relative" ref={wrapRef}>
        <button
          type="button"
          disabled={authBusy}
          onClick={() => {
            clearAuthError();
            void signInWithGoogle();
          }}
          data-testid="google-signin-btn"
          aria-label="Sign in with Google"
          className="font-brush flex items-center gap-1.5 rounded-md border border-white/20 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-3 sm:py-2 sm:text-sm"
        >
          <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">
            {authBusy ? 'Signing in...' : 'Sign In'}
          </span>
        </button>
        {authError && (
          <div
            role="alert"
            className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-[#FF2A1F]/40 bg-[#0d0d12] p-3 font-brush text-xs text-zinc-200 shadow-2xl"
          >
            <p>{authError}</p>
            <button
              type="button"
              onClick={clearAuthError}
              className="mt-2 text-[11px] text-[#FF2A1F] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    );
  }

  const label = user.displayName?.trim() || user.email?.split('@')[0] || 'Account';

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => {
          const next = !menuOpen;
          setMenuOpen(next);
          if (next && onRefreshOrders) onRefreshOrders();
        }}
        data-testid="account-menu-btn"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${label}`}
        className="font-brush flex items-center gap-2 rounded-md border border-white/20 bg-zinc-950/85 px-2 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-2.5 sm:py-1.5"
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className="h-5 w-5 rounded-full object-cover sm:h-6 sm:w-6"
          />
        ) : (
          <UserIcon className="h-4 w-4 text-[#FF2A1F]" aria-hidden="true" />
        )}
        <span className="hidden max-w-28 truncate sm:inline">{label}</span>
      </button>

      {menuOpen && (
        <div
          data-testid="account-dropdown"
          className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-white/15 bg-[#0a0a0f] shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
        >
          <div className="border-b border-white/10 px-4 py-3">
            <p className="font-display truncate text-lg tracking-wide text-white">
              {label}
            </p>
            <p className="font-brush truncate text-xs text-zinc-400">
              {user.email}
            </p>
          </div>

          <div className="max-h-48 overflow-y-auto px-4 py-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs text-zinc-400">
              <PackageCheck className="h-3.5 w-3.5 text-[#FF2A1F]" aria-hidden="true" />
              <span className="font-brush">Saved Orders</span>
            </div>
            {recentOrders.length === 0 ? (
              <p className="font-brush text-xs text-zinc-500">
                No reserved orders yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentOrders.slice(0, 5).map((ord) => (
                  <li
                    key={ord.orderId}
                    className="rounded-md border border-white/10 bg-zinc-950/90 px-2.5 py-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-tabular text-xs text-white">
                        {ord.orderId}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#FF2A1F]">
                        ${ord.totalCostUsd}
                      </span>
                    </div>
                    <p className="font-brush mt-0.5 truncate text-[11px] text-zinc-400">
                      {ord.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-white/10 bg-zinc-950/90 p-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => {
                setMenuOpen(false);
                void signOutUser();
              }}
              data-testid="google-signout-btn"
              className="font-brush flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 transition-colors hover:border-[#FF2A1F] hover:text-white disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
