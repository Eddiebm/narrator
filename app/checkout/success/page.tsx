'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';

export default function CheckoutSuccessPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Wait a moment, then redirect to studio
    const timer = setTimeout(() => {
      setLoading(false);
      router.push('/studio');
    }, 3000);

    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="text-center">
        {loading ? (
          <>
            <Loader2 className="w-16 h-16 text-accent mx-auto mb-4 animate-spin" />
            <h1 className="text-2xl font-bold text-ink mb-2">Processing your subscription...</h1>
            <p className="text-ink-muted">You'll be redirected to Studio shortly</p>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-ink mb-2">Subscription confirmed!</h1>
            <p className="text-ink-muted">Welcome to Narrator Pro. Redirecting...</p>
          </>
        )}
      </div>
    </div>
  );
}
