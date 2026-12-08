'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, X } from 'lucide-react';

export default function CheckoutCancelPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <X className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-ink mb-2">Payment cancelled</h1>
        <p className="text-ink-muted mb-8">No charges were made. You can try again anytime.</p>

        <div className="space-y-3">
          <button
            onClick={() => router.push('/pricing')}
            className="w-full py-2 bg-accent text-white rounded-lg font-semibold hover:bg-accent/90"
          >
            Back to pricing
          </button>
          <button
            onClick={() => router.push('/studio')}
            className="w-full flex items-center justify-center gap-2 py-2 border border-surface-border text-ink rounded-lg hover:bg-surface-card"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Studio
          </button>
        </div>
      </div>
    </div>
  );
}
