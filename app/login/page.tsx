'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loginUser } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!email || !email.includes('@')) {
        setError('Please enter a valid email');
        setLoading(false);
        return;
      }

      loginUser(email);
      router.push('/studio');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-surface-card border border-surface-border rounded-2xl p-8">
          <h1 className="text-3xl font-bold text-ink mb-2 text-center">Narrator</h1>
          <p className="text-ink-muted text-center mb-8">PowerPoint → Video in 30 seconds</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2 border border-surface-border rounded-lg bg-surface text-ink placeholder-ink-muted focus:outline-none focus:border-accent"
                disabled={loading}
              />
            </div>

            {error && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 bg-accent text-white rounded-lg font-semibold hover:bg-accent/90 disabled:opacity-50 transition-all"
            >
              {loading ? 'Logging in...' : 'Continue'}
            </button>
          </form>

          <p className="text-xs text-ink-muted text-center mt-6">
            We'll create an account if you don't have one
          </p>
        </div>

        <p className="text-center text-ink-muted text-xs mt-8">
          By continuing, you agree to our{' '}
          <button className="text-accent hover:underline">Terms of Service</button>
        </p>
      </div>
    </div>
  );
}
