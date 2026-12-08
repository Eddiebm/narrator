'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { TEMPLATES } from '@/lib/templates';
import { getCurrentUser } from '@/lib/auth';

export default function TemplatesPage() {
  const router = useRouter();
  const user = getCurrentUser();

  const canUse = (tier: string) => {
    if (!user) return tier === 'free';
    if (user.tier === 'business') return true;
    if (user.tier === 'pro') return tier !== 'business';
    return tier === 'free';
  };

  const handleUseTemplate = (templateId: string) => {
    router.push(`/studio?template=${templateId}`);
  };

  const byCategory = TEMPLATES.reduce(
    (acc, template) => {
      if (!acc[template.category]) acc[template.category] = [];
      acc[template.category].push(template);
      return acc;
    },
    {} as Record<string, typeof TEMPLATES>
  );

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Header */}
      <header className="border-b border-surface-border bg-surface-card">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => router.back()} className="text-ink-muted hover:text-ink">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-bold">Templates</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-12">
        {(
          Object.entries(byCategory) as [
            string,
            typeof TEMPLATES,
          ][]
        ).map(([category, templates]) => (
          <div key={category} className="mb-16">
            <h2 className="text-2xl font-bold mb-6 capitalize">{category}</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {templates.map((template) => {
                const locked = !canUse(template.tier);
                return (
                  <div
                    key={template.id}
                    className={`rounded-2xl border-2 p-6 transition-all ${
                      locked
                        ? 'border-surface-border opacity-60'
                        : 'border-surface-border hover:border-accent cursor-pointer'
                    }`}
                    onClick={() => !locked && handleUseTemplate(template.id)}
                  >
                    {locked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-surface/80 rounded-2xl">
                        <div className="flex flex-col items-center gap-2">
                          <Lock className="w-6 h-6 text-ink-muted" />
                          <span className="text-xs font-semibold capitalize">{template.tier}</span>
                        </div>
                      </div>
                    )}

                    <h3 className="text-lg font-bold mb-2">{template.name}</h3>
                    <p className="text-sm text-ink-muted mb-4">{template.description}</p>

                    <div className="space-y-2 text-xs text-ink-muted">
                      <div>
                        <span className="font-semibold">Voice:</span> {template.defaultVoice.split('-')[1]}
                      </div>
                      <div>
                        <span className="font-semibold">Tone:</span>{' '}
                        {template.defaultTone.charAt(0).toUpperCase() + template.defaultTone.slice(1)}
                      </div>
                      <div>
                        <span className="font-semibold">Speed:</span> {template.defaultSpeed.toFixed(1)}x
                      </div>
                      <div>
                        <span className="font-semibold">Formats:</span>{' '}
                        {template.aspectRatios.map((r) => {
                          const labels = {
                            landscape: '16:9',
                            square: '1:1',
                            portrait: '4:5',
                            story: '9:16',
                          };
                          return labels[r];
                        }).join(', ')}
                      </div>
                    </div>

                    {template.exampleScript && (
                      <div className="mt-4 p-3 bg-surface-card rounded text-xs text-ink-muted border border-surface-border">
                        <p className="font-semibold mb-2">Example:</p>
                        <p>{template.exampleScript}</p>
                      </div>
                    )}

                    {!locked && (
                      <button className="w-full mt-6 py-2 bg-accent text-white rounded-lg text-sm font-semibold hover:bg-accent/90">
                        Use This Template
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
