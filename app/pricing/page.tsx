'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { PRICING_TIERS } from '@/lib/templates';
import { getCurrentUser, upgradeUser } from '@/lib/auth';

export default function PricingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const user = getCurrentUser();

  const handleUpgrade = async (tier: 'pro' | 'business') => {
    if (!user) {
      router.push('/login');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, email: user.email, tier }),
      });

      if (!res.ok) throw new Error('Checkout creation failed');

      const { url } = await res.json();
      if (url) {
        window.location.href = url; // Redirect to Stripe
      }
    } catch (err) {
      console.error('Upgrade error:', err);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Header */}
      <header className="border-b border-surface-border bg-surface-card">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => router.back()} className="text-ink-muted hover:text-ink">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-bold">Pricing</h1>
          {user && <span className="ml-auto text-sm text-ink-muted">{user.email}</span>}
        </div>
      </header>

      {/* Pricing cards */}
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold mb-4">Simple, transparent pricing</h2>
          <p className="text-ink-muted text-lg">Start free, upgrade when you need more</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {PRICING_TIERS.map((tier) => {
            const isCurrent = user?.tier === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border-2 p-8 transition-all ${
                  isCurrent
                    ? 'border-accent bg-accent/5'
                    : 'border-surface-border hover:border-accent/50'
                }`}
              >
                {isCurrent && (
                  <div className="mb-4 inline-block bg-accent text-white px-3 py-1 rounded-full text-xs font-semibold">
                    Current Plan
                  </div>
                )}

                <h3 className="text-2xl font-bold mb-2">{tier.name}</h3>
                <div className="mb-6">
                  <span className="text-4xl font-bold">${tier.price}</span>
                  {tier.price > 0 && <span className="text-ink-muted">/month</span>}
                </div>

                <p className="text-sm text-ink-muted mb-6">
                  {tier.limit ? `Up to ${tier.limit} videos/month` : 'Unlimited videos'}
                </p>

                {!isCurrent && (
                  <button
                    onClick={() => tier.id !== 'free' && handleUpgrade(tier.id as 'pro' | 'business')}
                    disabled={tier.id === 'free' || loading}
                    className={`w-full py-2 rounded-lg font-semibold mb-8 transition-all ${
                      tier.id === 'free'
                        ? 'bg-surface-card text-ink-muted cursor-default'
                        : 'bg-accent text-white hover:bg-accent/90'
                    }`}
                  >
                    {tier.id === 'free' ? 'Get Started' : `Upgrade to ${tier.name}`}
                  </button>
                )}
                {isCurrent && (
                  <button
                    disabled
                    className="w-full py-2 rounded-lg font-semibold mb-8 bg-surface-card text-ink-muted"
                  >
                    Active
                  </button>
                )}

                <div className="space-y-3">
                  {tier.features.map((feature) => (
                    <div key={feature} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* FAQ */}
        <div className="mt-20 max-w-2xl">
          <h3 className="text-2xl font-bold mb-8">FAQ</h3>
          <div className="space-y-6">
            <div>
              <h4 className="font-semibold mb-2">Can I change plans anytime?</h4>
              <p className="text-ink-muted">Yes, upgrade or downgrade anytime. Changes take effect immediately.</p>
            </div>
            <div>
              <h4 className="font-semibold mb-2">What counts as a video?</h4>
              <p className="text-ink-muted">One video = one complete export (MP4 or MP3). Regenerating the same project counts as a new video.</p>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Do videos expire?</h4>
              <p className="text-ink-muted">No, your videos are yours forever. You can download and keep them.</p>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Can I use the API on Free tier?</h4>
              <p className="text-ink-muted">No, API access requires Business plan. Pro plan gets batch processing.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
