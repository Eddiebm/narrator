'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Loader2, X, CheckCircle2, ImagePlus } from 'lucide-react';

export interface FoundImage {
  id: number;
  url: string;
  thumb: string;
  alt: string;
  photographer: string;
}

interface Props {
  script: string;
  title: string;
  orientation: 'landscape' | 'portrait' | 'square';
  onAdd: (urls: string[]) => void;
  onClose: () => void;
}

export default function ImageSearch({ script, title, orientation, onAdd, onClose }: Props) {
  const [queries, setQueries] = useState<string[]>([]);
  const [activeQuery, setActiveQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [photos, setPhotos] = useState<FoundImage[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loadingQueries, setLoadingQueries] = useState(true);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get AI-suggested queries
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/suggest-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ script, title }),
        });
        const data = await res.json() as { queries?: string[] };
        if (cancelled) return;
        const qs = data.queries ?? [];
        setQueries(qs);
        if (qs[0]) {
          setActiveQuery(qs[0]);
          setSearchInput(qs[0]);
        }
      } catch {
        if (!cancelled) setError('Could not generate suggestions.');
      } finally {
        if (!cancelled) setLoadingQueries(false);
      }
    })();
    return () => { cancelled = true; };
  }, [script, title]);

  // Search Pexels when activeQuery changes
  const search = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setLoadingPhotos(true);
    setError(null);
    try {
      const res = await fetch(`/api/image-search?q=${encodeURIComponent(q)}&orientation=${orientation}`);
      const data = await res.json() as { photos?: FoundImage[]; error?: string };
      if (data.error) {
        setError(data.error === 'UNSPLASH_ACCESS_KEY not configured'
          ? 'Add UNSPLASH_ACCESS_KEY to your Vercel env vars to enable image search.'
          : data.error);
        setPhotos([]);
      } else {
        setPhotos(data.photos ?? []);
        setSelected(new Set());
      }
    } catch {
      setError('Search failed. Check your network.');
    } finally {
      setLoadingPhotos(false);
    }
  }, [orientation]);

  useEffect(() => {
    if (activeQuery) search(activeQuery);
  }, [activeQuery, search]);

  const toggle = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleAdd = async () => {
    const chosen = photos.filter(p => selected.has(p.id));
    if (!chosen.length) return;

    // Download through proxy so canvas export stays clean
    const urls = await Promise.all(
      chosen.map(async p => {
        const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(p.url)}`;
        const res = await fetch(proxyUrl);
        const blob = await res.blob();
        return URL.createObjectURL(blob);
      })
    );
    onAdd(urls);
    onClose();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setActiveQuery(searchInput.trim());
    }
  };

  return (
    <div className="border-t border-surface-border bg-surface/60 rounded-b-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-surface-border">
        <ImagePlus className="w-3.5 h-3.5 text-accent-light flex-shrink-0" />
        <span className="text-xs font-medium text-ink flex-shrink-0">Find images</span>

        {/* AI query tabs */}
        {loadingQueries ? (
          <div className="flex items-center gap-1 text-ink-dim text-xs ml-1">
            <Loader2 className="w-3 h-3 animate-spin" /> suggesting…
          </div>
        ) : (
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-1">
            {queries.map(q => (
              <button
                key={q}
                onClick={() => { setActiveQuery(q); setSearchInput(q); }}
                className={`flex-shrink-0 px-2.5 py-1 rounded-md text-xs transition-all ${
                  activeQuery === q
                    ? 'bg-accent/15 text-accent-light'
                    : 'bg-surface-card border border-surface-border hover:border-accent/50 text-ink-muted hover:text-ink'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <button onClick={onClose} className="text-ink-dim hover:text-ink transition-colors flex-shrink-0 ml-auto">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Custom search */}
      <form onSubmit={handleSearch} className="flex items-center gap-2 px-4 py-2 border-b border-surface-border">
        <Search className="w-3.5 h-3.5 text-ink-dim flex-shrink-0" />
        <input
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          placeholder="Search for images…"
          className="flex-1 bg-transparent text-sm text-ink focus:outline-none placeholder-ink-dim"
        />
        <button
          type="submit"
          className="text-xs text-accent-light hover:text-accent font-medium flex-shrink-0"
        >
          Search
        </button>
      </form>

      {/* Results */}
      <div className="px-4 py-3 min-h-[120px]">
        {error && (
          <p className="text-xs text-red-400 text-center py-4">{error}</p>
        )}
        {loadingPhotos && !error && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-accent-light" />
          </div>
        )}
        {!loadingPhotos && !error && photos.length === 0 && activeQuery && (
          <p className="text-xs text-ink-dim text-center py-4">No results for "{activeQuery}"</p>
        )}
        {!loadingPhotos && !error && photos.length > 0 && (
          <div className="grid grid-cols-5 gap-1.5 overflow-y-auto max-h-64">
            {photos.map(photo => {
              const sel = selected.has(photo.id);
              return (
                <button
                  key={photo.id}
                  onClick={() => toggle(photo.id)}
                  title={photo.alt}
                  className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                    sel ? 'border-accent' : 'border-transparent hover:border-surface-border'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.thumb} alt={photo.alt} className="w-full h-full object-cover" />
                  {sel && (
                    <div className="absolute inset-0 bg-accent/20 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5 text-white drop-shadow" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      {photos.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-surface-border">
          <span className="text-xs text-ink-dim">
            {selected.size > 0 ? `${selected.size} selected` : 'Click photos to select'}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-dim">
              Photos by Unsplash
            </span>
            <button
              onClick={handleAdd}
              disabled={selected.size === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent/90 disabled:opacity-40 text-white text-xs rounded-lg font-medium transition-all"
            >
              <ImagePlus className="w-3 h-3" />
              Add {selected.size > 0 ? selected.size : ''} to slide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
