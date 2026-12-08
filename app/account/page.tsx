'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LogOut, Zap } from 'lucide-react';
import { getCurrentUser, logoutUser } from '@/lib/auth';
import { PRICING_TIERS } from '@/lib/templates';

export default function AccountPage() {
  const router = useRouter();
  const user = getCurrentUser();
  const [showLogout, setShowLogout] = useState(false);

  if (!user) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="text-center">
          <p className="text-ink-muted mb-4">Not logged in</p>
          <button
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-accent text-white rounded-lg"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  const currentTier = PRICING_TIERS.find(t => t.id === user.tier);
  const videosRemaining = user.tier === 'free' ? 5 - user.videosUsedThisMonth : '∞';

  const handleLogout = () => {
    logoutUser();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Header */}
      <header className="border-b border-surface-border bg-surface-card">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => router.back()} className="text-ink-muted hover:text-ink">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-bold">Account</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-12">
        {/* User info */}
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 mb-8">
          <h2 className="text-2xl font-bold mb-4">Welcome, {user.email}</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Email</span>
              <span>{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Member since</span>
              <span>{new Date(user.createdAt).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">User ID</span>
              <span className="font-mono text-xs">{user.id}</span>
            </div>
          </div>
        </div>

        {/* Current plan */}
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="text-2xl font-bold mb-2">{currentTier?.name} Plan</h3>
              <p className="text-ink-muted">
                {currentTier?.price === 0 ? 'Free forever' : `$${currentTier?.price}/month`}
              </p>
            </div>
            <Zap className="w-6 h-6 text-accent" />
          </div>

          {/* Usage */}
          {user.tier === 'free' && (
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span>Videos used this month</span>
                <span>{user.videosUsedThisMonth} / 5</span>
              </div>
              <div className="h-2 bg-surface-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${(user.videosUsedThisMonth / 5) * 100}%` }}
                />
              </div>
            </div>
          )}

          {user.tier !== 'pro' && user.tier !== 'business' && (
            <button
              onClick={() => router.push('/pricing')}
              className="w-full py-2 bg-accent text-white rounded-lg font-semibold hover:bg-accent/90"
            >
              Upgrade to Pro
            </button>
          )}

          {user.tier === 'pro' && (
            <button
              onClick={() => router.push('/pricing')}
              className="w-full py-2 border border-accent text-accent rounded-lg font-semibold hover:bg-accent/10"
            >
              Upgrade to Business
            </button>
          )}
        </div>

        {/* Features */}
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 mb-8">
          <h3 className="text-lg font-bold mb-4">Your features</h3>
          <div className="space-y-2">
            {currentTier?.features.map((feature) => (
              <div key={feature} className="flex items-center gap-2 text-sm">
                <div className="w-2 h-2 bg-accent rounded-full" />
                {feature}
              </div>
            ))}
          </div>
        </div>

        {/* Logout */}
        <div className="border-t border-surface-border pt-8">
          {!showLogout ? (
            <button
              onClick={() => setShowLogout(true)}
              className="flex items-center gap-2 text-ink-muted hover:text-ink transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          ) : (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
              <p className="text-sm mb-4">Sure you want to logout?</p>
              <div className="flex gap-2">
                <button
                  onClick={handleLogout}
                  className="flex-1 py-2 bg-red-500 text-white rounded-lg font-semibold hover:bg-red-600"
                >
                  Yes, logout
                </button>
                <button
                  onClick={() => setShowLogout(false)}
                  className="flex-1 py-2 border border-surface-border rounded-lg hover:bg-surface"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
