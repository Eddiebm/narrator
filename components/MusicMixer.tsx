'use client';

import { useState, useRef, useCallback } from 'react';
import { Music2, Upload, Play, Pause, X, Volume2, ChevronDown, ChevronUp } from 'lucide-react';
import { MUSIC_LIBRARY, MusicSource } from '@/lib/audioMix';

interface Props {
  value: MusicSource | null;
  volume: number;
  onChange: (source: MusicSource | null) => void;
  onVolumeChange: (v: number) => void;
}

export default function MusicMixer({ value, volume, onChange, onVolumeChange }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [previewing, setPreviewing] = useState<string | null>(null);
  const previewRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewTrack = useCallback((url: string, id: string) => {
    if (previewing === id) {
      previewRef.current?.pause();
      setPreviewing(null);
      return;
    }
    if (previewRef.current) previewRef.current.pause();
    const audio = new Audio(`/api/music-proxy?url=${encodeURIComponent(url)}`);
    audio.volume = 0.4;
    audio.play().catch(() => {});
    audio.onended = () => setPreviewing(null);
    previewRef.current = audio;
    setPreviewing(id);
  }, [previewing]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onChange({ type: 'upload', file, name: file.name.replace(/\.[^.]+$/, '') });
    setOpen(false);
    e.target.value = '';
  }, [onChange]);

  const selectedLabel = value
    ? value.type === 'upload' ? value.name : value.track.name
    : null;

  return (
    <div className="relative">
      {/* Toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 px-3 py-1.5 border text-sm rounded-lg font-medium transition-all ${
          value
            ? 'bg-accent/10 border-accent/50 text-accent-light'
            : 'bg-surface-card border-surface-border hover:border-accent text-ink-muted hover:text-ink'
        }`}
      >
        <Music2 className="w-3.5 h-3.5 flex-shrink-0" />
        <span className="hidden sm:inline truncate max-w-[120px]">
          {selectedLabel ?? 'Add Music'}
        </span>
        {value && (
          <button
            onClick={(e) => { e.stopPropagation(); onChange(null); }}
            className="ml-0.5 hover:text-red-400 transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        )}
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-80 bg-surface-card border border-surface-border rounded-xl shadow-xl z-50 overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-surface-border">
            {(['library', 'upload'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-2.5 text-xs font-medium capitalize transition-all ${
                  tab === t
                    ? 'text-accent-light border-b-2 border-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t === 'library' ? 'Music Library' : 'Upload Track'}
              </button>
            ))}
          </div>

          {tab === 'library' && (
            <div className="p-2 max-h-64 overflow-y-auto flex flex-col gap-1">
              {MUSIC_LIBRARY.map(track => {
                const isSelected = value?.type === 'library' && value.track.id === track.id;
                return (
                  <div
                    key={track.id}
                    onClick={() => { onChange({ type: 'library', track }); setOpen(false); }}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-accent/15 border border-accent/40'
                        : 'hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{track.name}</p>
                      <p className="text-xs text-ink-muted">{track.mood} · {track.artist}</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); previewTrack(track.url, track.id); }}
                      className="w-7 h-7 rounded-full bg-surface border border-surface-border hover:border-accent flex items-center justify-center flex-shrink-0 transition-all"
                    >
                      {previewing === track.id
                        ? <Pause className="w-3 h-3" />
                        : <Play className="w-3 h-3 ml-0.5" />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upload' && (
            <div className="p-4 flex flex-col gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-surface-border hover:border-accent rounded-xl py-8 flex flex-col items-center gap-2 transition-all"
              >
                <Upload className="w-6 h-6 text-ink-muted" />
                <p className="text-sm font-medium text-ink">Choose audio file</p>
                <p className="text-xs text-ink-muted">MP3, WAV, OGG, AAC</p>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>
          )}

          {/* Volume slider */}
          {value && (
            <div className="px-4 py-3 border-t border-surface-border flex items-center gap-3">
              <Volume2 className="w-3.5 h-3.5 text-ink-muted flex-shrink-0" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => onVolumeChange(parseInt(e.target.value) / 100)}
                className="flex-1 h-1.5 appearance-none rounded-full bg-surface-border [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent cursor-pointer"
              />
              <span className="text-xs text-ink-muted w-8 text-right">{Math.round(volume * 100)}%</span>
            </div>
          )}

          <div className="px-4 py-2 border-t border-surface-border">
            <p className="text-xs text-ink-dim">Music mixes into the exported WAV file</p>
          </div>
        </div>
      )}
    </div>
  );
}
