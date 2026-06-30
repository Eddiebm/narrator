'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Plus, Trash2, Play, Pause, Loader2, Download,
  GripVertical, Mic, Film, X, Sparkles, ChevronDown, Upload, Copy,
} from 'lucide-react';
import MusicMixer from '@/components/MusicMixer';
import { type MusicSource } from '@/lib/audioMix';
import ImageSearch from '@/components/ImageSearch';
import { TONES, getToneById, type Tone } from '@/lib/tones';
import { parsePptx, type ParsedSlide } from '@/lib/pptxParser';

// ─── Voice pool ────────────────────────────────────────────────────────────
const VOICE_POOL = [
  { id: 'eddie-clone',             name: 'Eddie',       region: 'Your Voice' },
  { id: 'en-US-JennyNeural',       name: 'Jenny',       region: 'American Female' },
  { id: 'en-GB-RyanNeural',        name: 'Ryan',        region: 'British Male' },
  { id: 'en-GB-SoniaNeural',       name: 'Sonia',       region: 'British Female' },
  { id: 'en-US-ChristopherNeural', name: 'Christopher', region: 'American Male' },
  { id: 'en-AU-WilliamNeural',     name: 'William',     region: 'Australian Male' },
  { id: 'en-AU-NatashaNeural',     name: 'Natasha',     region: 'Australian Female' },
  { id: 'en-NG-AbeoNeural',        name: 'Abeo',        region: 'Nigerian Male' },
  { id: 'en-NG-EzinneNeural',      name: 'Ezinne',      region: 'Nigerian Female' },
  { id: 'en-GH-NanaNeural',        name: 'Nana',        region: 'Ghanaian Female' },
  { id: 'en-KE-AsiliaNeural',      name: 'Asilia',      region: 'Kenyan Female' },
  { id: 'en-KE-ChilembaNeural',    name: 'Chilemba',    region: 'Kenyan Male' },
  { id: 'en-ZA-LeahNeural',        name: 'Leah',        region: 'South African Female' },
  { id: 'en-ZA-LukeNeural',        name: 'Luke',        region: 'South African Male' },
];

// ─── Format presets ───────────────────────────────────────────────────────────
const FORMATS = [
  { id: 'landscape', label: 'YouTube / LinkedIn', sub: '16:9',  w: 1920, h: 1080 },
  { id: 'square',    label: 'Instagram / Facebook', sub: '1:1', w: 1080, h: 1080 },
  { id: 'portrait',  label: 'Instagram Feed',  sub: '4:5',      w: 1080, h: 1350 },
  { id: 'story',     label: 'TikTok / Reels',  sub: '9:16',    w: 1080, h: 1920 },
] as const;
type FormatId = typeof FORMATS[number]['id'];

// ─── Types ────────────────────────────────────────────────────────────────────
interface SlideImage { id: string; file?: File; url: string }
interface Slide {
  id: string;
  images: SlideImage[];
  title: string;
  script: string;
  tone: Tone;
  voiceOverride?: string;
  speed: number; // 0.25 to 4.0
  audioBlob: Blob | null;
  isGenerating: boolean;
}

// ─── Canvas helpers ───────────────────────────────────────────────────────────
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = img.naturalWidth * scale;
  const sh = img.naturalHeight * scale;
  ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh);
}

function getSupportedMime() {
  if (typeof MediaRecorder === 'undefined') throw new Error('MediaRecorder not supported');
  for (const t of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'])
    if (MediaRecorder.isTypeSupported(t)) return t;
  return 'video/webm';
}

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }

// ─── Component ────────────────────────────────────────────────────────────────
export default function StudioPage() {
  const router = useRouter();
  const [slides, setSlides] = useState<Slide[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('narrator-studio-slides');
      if (!saved) return [];
      const data = JSON.parse(saved);
      // Convert back to TONE objects (they're just IDs in storage)
      return data.map((s: any) => ({
        ...s,
        tone: getToneById(s.tone.id),
        audioBlob: null, // don't restore audio
      }));
    } catch {
      return [];
    }
  });
  const [format, setFormat] = useState<FormatId>('landscape');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [musicSource, setMusicSource] = useState<MusicSource | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.15);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [showFormatPicker, setShowFormatPicker] = useState(false);
  const [imageSearchSlideId, setImageSearchSlideId] = useState<string | null>(null);
  const [narratorVoice, setNarratorVoice] = useState('en-US-JennyNeural');
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const slideFileInputRef = useRef<HTMLInputElement>(null);
  const pptxFileInputRef = useRef<HTMLInputElement>(null);
  const pasteInputRef = useRef<HTMLTextAreaElement>(null);
  const addingToSlideRef = useRef<string | null>(null);

  // ── Save to localStorage ───────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined' || slides.length === 0) return;
    try {
      const toSave = slides.map(s => ({
        ...s,
        audioBlob: null, // don't save blobs
        tone: { id: s.tone.id }, // save only the tone ID
      }));
      localStorage.setItem('narrator-studio-slides', JSON.stringify(toSave));
    } catch (e) {
      // silently fail if localStorage is full or unavailable
    }
  }, [slides]);

  const fmt = FORMATS.find(f => f.id === format)!;
  const pexelsOrientation = format === 'story' || format === 'portrait' ? 'portrait'
    : format === 'square' ? 'square' : 'landscape';

  // ── Add found images (blob URLs from ImageSearch) to a slide ─────────────
  const addFoundImagesToSlide = useCallback((slideId: string, urls: string[]) => {
    const imgs: SlideImage[] = urls.map(url => ({ id: uid(), url }));
    setSlides(prev => prev.map(s =>
      s.id === slideId ? { ...s, images: [...s.images, ...imgs] } : s
    ));
  }, []);

  // ── Image helpers ──────────────────────────────────────────────────────────
  const filesToImages = (files: File[]): SlideImage[] =>
    files.filter(f => f.type.startsWith('image/')).map(f => ({
      id: uid(), file: f, url: URL.createObjectURL(f),
    }));

  // ── Add new slides from images ─────────────────────────────────────────────
  const addSlides = useCallback(async (files: File[]) => {
    // Check for PPTX files first
    const pptxFile = Array.from(files).find(f => f.name.endsWith('.pptx'));
    if (pptxFile) {
      try {
        const parsed = await parsePptx(pptxFile);
        const newSlides = parsed.map((slide: ParsedSlide) => ({
          id: uid(),
          images: slide.images.map((url, idx) => ({ id: uid(), url })),
          title: `Slide`,
          script: slide.text,
          tone: TONES[0]!,
          speed: 1.0,
          audioBlob: null,
          isGenerating: false,
        }));
        setSlides(prev => [...prev, ...newSlides]);
        return;
      } catch (err) {
        setExportError(`Failed to parse PPTX: ${err instanceof Error ? err.message : 'Unknown error'}`);
        return;
      }
    }

    // Handle image files
    const imgs = filesToImages(files);
    if (!imgs.length) return;
    const newSlide: Slide = {
      id: uid(),
      images: imgs,
      title: imgs[0].file?.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ') ?? '',
      script: '',
      tone: TONES[0]!,
      speed: 1.0,
      audioBlob: null,
      isGenerating: false,
    };
    setSlides(prev => [...prev, newSlide]);
  }, []);

  // ── Add images to an existing slide ───────────────────────────────────────
  const addImagesToSlide = useCallback((slideId: string, files: File[]) => {
    const imgs = filesToImages(files);
    if (!imgs.length) return;
    setSlides(prev => prev.map(s =>
      s.id === slideId ? { ...s, images: [...s.images, ...imgs] } : s
    ));
  }, []);

  const removeImageFromSlide = useCallback((slideId: string, imgId: string) => {
    setSlides(prev => prev.map(s => {
      if (s.id !== slideId) return s;
      const img = s.images.find(i => i.id === imgId);
      if (img) URL.revokeObjectURL(img.url);
      const images = s.images.filter(i => i.id !== imgId);
      return images.length ? { ...s, images } : s; // keep at least one
    }));
  }, []);

  const removeSlide = useCallback((id: string) => {
    setSlides(prev => {
      const s = prev.find(s => s.id === id);
      if (s) s.images.forEach(i => URL.revokeObjectURL(i.url));
      return prev.filter(s => s.id !== id);
    });
  }, []);

  const duplicateSlide = useCallback((id: string) => {
    setSlides(prev => {
      const slide = prev.find(s => s.id === id);
      if (!slide) return prev;
      const idx = prev.indexOf(slide);
      const duplicate: Slide = {
        ...slide,
        id: uid(),
        images: slide.images.map(img => ({ ...img, id: uid() })),
        audioBlob: null,
        isGenerating: false,
      };
      return [...prev.slice(0, idx + 1), duplicate, ...prev.slice(idx + 1)];
    });
  }, []);

  const updateScript = useCallback((id: string, script: string) => {
    setSlides(prev => prev.map(s => s.id === id ? { ...s, script, audioBlob: null } : s));
  }, []);

  // ── File inputs ────────────────────────────────────────────────────────────
  const handleMainInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addSlides(Array.from(e.target.files));
    e.target.value = '';
  }, [addSlides]);

  const handleSlideInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const id = addingToSlideRef.current;
    if (id && e.target.files) addImagesToSlide(id, Array.from(e.target.files));
    addingToSlideRef.current = null;
    e.target.value = '';
  }, [addImagesToSlide]);

  const triggerAddToSlide = (slideId: string) => {
    addingToSlideRef.current = slideId;
    slideFileInputRef.current?.click();
  };

  const handlePptxInput = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    const file = e.target.files[0];
    if (!file.name.endsWith('.pptx')) return;
    try {
      const parsed = await parsePptx(file);
      const newSlides = parsed.map((slide: ParsedSlide) => ({
        id: uid(),
        images: slide.images.map((url, idx) => ({ id: uid(), url })),
        title: `Slide ${slides.length + 1}`,
        script: slide.text,
        tone: TONES[0]!,
        speed: 1.0,
        audioBlob: null,
        isGenerating: false,
      }));
      setSlides(prev => [...prev, ...newSlides]);
    } catch (err) {
      setExportError(`Failed to parse PPTX: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
    e.target.value = '';
  }, [slides.length, addSlides]);

  // ── Paste ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const pasteInput = pasteInputRef.current;
    if (!pasteInput) return;

    // Keep the hidden textarea focused so paste events fire
    pasteInput.focus();
    const refocusInterval = setInterval(() => {
      if (document.activeElement !== pasteInput) {
        pasteInput.focus();
      }
    }, 1000);

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items || items.length === 0) return;

      e.preventDefault();

      // Check for image (from PowerPoint slide copy)
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            const url = URL.createObjectURL(file);
            const newSlide: Slide = {
              id: uid(),
              images: [{ id: uid(), url }],
              title: `Slide ${slides.length + 1}`,
              script: '',
              tone: TONES[0]!,
              speed: 1.0,
              audioBlob: null,
              isGenerating: false,
            };
            setSlides(prev => [...prev, newSlide]);
            return;
          }
        }
      }

      // Check for text
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.includes('text')) {
          items[i].getAsString((text: string) => {
            if (text.trim()) {
              const newSlide: Slide = {
                id: uid(),
                images: [],
                title: `Slide ${slides.length + 1}`,
                script: text.trim(),
                tone: TONES[0]!,
                speed: 1.0,
                audioBlob: null,
                isGenerating: false,
              };
              setSlides(prev => [...prev, newSlide]);
            }
          });
          return;
        }
      }
    };

    pasteInput.addEventListener('paste', handlePaste);
    return () => {
      clearInterval(refocusInterval);
      pasteInput.removeEventListener('paste', handlePaste);
    };
  }, []);

  // ── Drop ───────────────────────────────────────────────────────────────────
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) addSlides(Array.from(e.dataTransfer.files));
  }, [addSlides]);

  // ── Drag to reorder slides ─────────────────────────────────────────────────
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('slideId', id);
  };
  const handleDropOnSlide = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('slideId');
    if (!sourceId || sourceId === targetId) return;
    setSlides(prev => {
      const arr = [...prev];
      const from = arr.findIndex(s => s.id === sourceId);
      const to = arr.findIndex(s => s.id === targetId);
      if (from < 0 || to < 0) return arr;
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return arr;
    });
  }, []);

  // ── Generate TTS ───────────────────────────────────────────────────────────
  const generateAudio = useCallback(async (id: string) => {
    const slide = slides.find(s => s.id === id);
    if (!slide?.script.trim()) return;
    setSlides(prev => prev.map(s => s.id === id ? { ...s, isGenerating: true, audioBlob: null } : s));
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: slide.script, voice: slide.voiceOverride ?? narratorVoice, speed: slide.speed }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error ?? `TTS ${res.status}`);
      }
      const blob = await res.blob();
      setSlides(prev => prev.map(s => s.id === id ? { ...s, audioBlob: blob, isGenerating: false } : s));
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Audio generation failed');
      setSlides(prev => prev.map(s => s.id === id ? { ...s, isGenerating: false } : s));
    }
  }, [slides]);

  const generateAll = useCallback(async () => {
    for (const slide of slides) {
      if (slide.script.trim() && !slide.audioBlob && !slide.isGenerating) {
        await generateAudio(slide.id);
      }
    }
  }, [slides, generateAudio]);

  // ── Preview audio ──────────────────────────────────────────────────────────
  const togglePreview = useCallback((id: string, blob: Blob | null) => {
    if (!blob) return;
    if (previewingId === id) {
      previewAudioRef.current?.pause();
      setPreviewingId(null);
      return;
    }
    if (previewAudioRef.current) previewAudioRef.current.pause();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => { setPreviewingId(null); URL.revokeObjectURL(url); };
    audio.play().catch(() => {});
    previewAudioRef.current = audio;
    setPreviewingId(id);
  }, [previewingId]);

  // ── Export MP4 ─────────────────────────────────────────────────────────────
  const exportVideo = useCallback(async () => {
    const valid = slides.filter(s => s.audioBlob && s.images.length);
    if (!valid.length) { setExportError('Generate voice for at least one slide first.'); return; }

    setIsExporting(true);
    setExportError(null);
    setExportProgress('Preparing…');

    try {
      const { w, h } = fmt;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      const audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const audioDest = audioCtx.createMediaStreamDestination();

      // Load music
      let musicBuffer: AudioBuffer | null = null;
      if (musicSource) {
        setExportProgress('Loading music…');
        try {
          const ab = musicSource.type === 'upload'
            ? await musicSource.file.arrayBuffer()
            : await fetch(`/api/music-proxy?url=${encodeURIComponent(musicSource.track.url)}`).then(r => r.arrayBuffer());
          musicBuffer = await audioCtx.decodeAudioData(ab);
        } catch { /* music optional */ }
      }

      // Decode voice
      setExportProgress('Decoding audio…');
      const decoded: { slide: Slide; buffer: AudioBuffer }[] = [];
      for (const slide of valid) {
        const ab = await slide.audioBlob!.arrayBuffer();
        decoded.push({ slide, buffer: await audioCtx.decodeAudioData(ab) });
      }

      const totalDuration = decoded.reduce((s, d) => s + d.buffer.duration, 0);

      // Schedule voice
      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = 1.0;
      voiceGain.connect(audioDest);
      let timeOffset = 0;
      for (const { buffer } of decoded) {
        const src = audioCtx.createBufferSource();
        src.buffer = buffer;
        src.connect(voiceGain);
        src.start(audioCtx.currentTime + timeOffset);
        timeOffset += buffer.duration;
      }

      // Schedule music (looped)
      if (musicBuffer) {
        const mGain = audioCtx.createGain();
        mGain.gain.value = musicVolume;
        mGain.connect(audioDest);
        let mOff = 0;
        while (mOff < totalDuration) {
          const src = audioCtx.createBufferSource();
          src.buffer = musicBuffer;
          src.connect(mGain);
          src.start(audioCtx.currentTime + mOff);
          mOff += musicBuffer.duration;
        }
      }

      // Set up recorder
      const mimeType = getSupportedMime();
      const videoTrack = canvas.captureStream(30).getVideoTracks()[0];
      const audioTrack = audioDest.stream.getAudioTracks()[0];
      const tracks: MediaStreamTrack[] = [videoTrack];
      if (audioTrack) tracks.push(audioTrack);
      const recorder = new MediaRecorder(new MediaStream(tracks), { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.start(100);

      // Render each slide with rotating images
      for (let i = 0; i < decoded.length; i++) {
        const { slide, buffer } = decoded[i];
        setExportProgress(`Rendering slide ${i + 1} / ${decoded.length}…`);

        // Pre-load all images for this slide
        const imgs = await Promise.all(slide.images.map(si =>
          new Promise<HTMLImageElement>((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = si.url;
          })
        ));

        const slideDuration = buffer.duration;
        const timePerImage = Math.max(1.5, slideDuration / imgs.length);

        // Cycle through images during this slide's audio
        let elapsed = 0;
        let imgIdx = 0;
        while (elapsed < slideDuration) {
          const img = imgs[imgIdx % imgs.length];
          const holdMs = Math.min(timePerImage, slideDuration - elapsed) * 1000;

          // Draw image
          ctx.fillStyle = '#0d0f14';
          ctx.fillRect(0, 0, w, h);
          drawImageCover(ctx, img, w, h);

          // Title bar (bottom)
          if (slide.title) {
            const barH = Math.round(h * 0.07);
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, h - barH, w, barH);
            ctx.font = `500 ${Math.round(h * 0.025)}px system-ui, sans-serif`;
            ctx.fillStyle = '#e4e4f0';
            ctx.textAlign = 'left';
            ctx.fillText(slide.title, Math.round(w * 0.03), h - Math.round(barH * 0.28));
            // Image counter (if multiple)
            if (imgs.length > 1) {
              ctx.textAlign = 'right';
              ctx.fillStyle = 'rgba(255,255,255,0.5)';
              ctx.font = `400 ${Math.round(h * 0.02)}px system-ui, sans-serif`;
              ctx.fillText(`${(imgIdx % imgs.length) + 1} / ${imgs.length}`, w - Math.round(w * 0.03), h - Math.round(barH * 0.28));
            }
            ctx.textAlign = 'start';
          }

          await new Promise<void>(r => setTimeout(r, holdMs));
          elapsed += timePerImage;
          imgIdx++;
        }
      }

      await new Promise<void>(r => { recorder.onstop = () => r(); recorder.stop(); });
      await audioCtx.close();

      const ext = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studio-${format}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      setExportProgress('');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  }, [slides, fmt, format, musicSource, musicVolume]);

  const readyCount = slides.filter(s => s.audioBlob).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-surface-border">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-2">
          <button onClick={() => router.push('/')} className="text-ink-muted hover:text-ink transition-colors flex-shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5 mr-2 flex-shrink-0">
            <Film className="w-4 h-4 text-accent-light" />
            <span className="font-medium text-sm">Studio</span>
          </div>

          {/* Format picker */}
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowFormatPicker(p => !p)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-card border border-surface-border hover:border-accent text-xs rounded-lg font-medium transition-all"
            >
              <span className="text-ink">{fmt.sub}</span>
              <span className="text-ink-muted hidden sm:inline">· {fmt.label}</span>
            </button>
            {showFormatPicker && (
              <div className="absolute top-full mt-1 left-0 bg-surface-card border border-surface-border rounded-xl shadow-xl z-50 w-56 overflow-hidden">
                {FORMATS.map(f => (
                  <button
                    key={f.id}
                    onClick={() => { setFormat(f.id); setShowFormatPicker(false); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-all ${
                      format === f.id ? 'bg-accent/10 text-accent-light' : 'hover:bg-surface-hover text-ink'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="text-xs text-ink-muted">{f.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1" />

          {slides.length > 0 && (
            <div className="relative flex-shrink-0">
              <select
                value={narratorVoice}
                onChange={(e) => setNarratorVoice(e.target.value)}
                title="Narrator voice"
                className="appearance-none bg-surface-card border border-surface-border text-xs text-ink rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:border-accent cursor-pointer"
              >
                {VOICE_POOL.map(v => (
                  <option key={v.id} value={v.id}>{v.name} · {v.region}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-muted pointer-events-none" />
            </div>
          )}

          {slides.some(s => s.script.trim() && !s.audioBlob) && (
            <button
              onClick={generateAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-card border border-surface-border hover:border-accent text-xs rounded-lg font-medium transition-all flex-shrink-0"
            >
              <Mic className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Generate all</span>
            </button>
          )}

          <MusicMixer
            value={musicSource}
            volume={musicVolume}
            onChange={setMusicSource}
            onVolumeChange={setMusicVolume}
          />

          <button
            onClick={exportVideo}
            disabled={isExporting || readyCount === 0}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-accent hover:bg-accent/90 disabled:opacity-50 text-white text-sm rounded-lg font-medium transition-all flex-shrink-0"
          >
            {isExporting
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span className="hidden sm:inline">{exportProgress || 'Exporting…'}</span></>
              : <><Download className="w-3.5 h-3.5" /><span className="hidden sm:inline">Export{readyCount > 0 ? ` (${readyCount}/${slides.length})` : ''}</span></>}
          </button>
        </div>
      </header>

      {exportError && (
        <div className="max-w-5xl mx-auto w-full px-4 pt-4">
          <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-4 py-2">{exportError}</p>
        </div>
      )}

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">
        {/* Empty state */}
        {slides.length === 0 && (
          <div className="flex flex-col gap-4">
            {/* Paste zone */}
            <div
              tabIndex={0}
              onPaste={(e) => {
                e.preventDefault();
                const items = e.clipboardData?.items;
                if (!items) return;
                for (let i = 0; i < items.length; i++) {
                  if (items[i].type.startsWith('image/')) {
                    const file = items[i].getAsFile();
                    if (file) {
                      const url = URL.createObjectURL(file);
                      const newSlide: Slide = {
                        id: uid(),
                        images: [{ id: uid(), url }],
                        title: `Slide 1`,
                        script: '',
                        tone: TONES[0]!,
                        speed: 1.0,
                        audioBlob: null,
                        isGenerating: false,
                      };
                      setSlides([newSlide]);
                      return;
                    }
                  }
                }
              }}
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
              onClick={() => mainFileInputRef.current?.click()}
              className="border-2 border-dashed border-accent/50 bg-accent/5 hover:bg-accent/10 rounded-2xl p-20 flex flex-col items-center gap-4 cursor-pointer transition-all outline-none focus:ring-2 focus:ring-accent"
            >
              <div className="w-16 h-16 rounded-2xl bg-surface-card border border-surface-border flex items-center justify-center">
                <Film className="w-8 h-8 text-ink-muted" />
              </div>
              <div className="text-center">
                <p className="font-medium text-ink mb-2">Drag a .pptx or images</p>
                <p className="text-sm text-ink-muted">Drag PowerPoint files for auto text extraction</p>
                <p className="text-sm text-ink-muted mt-2">Or drag/click to add JPG, PNG, WebP</p>
              </div>
            </div>

            {/* Upload section */}
            <div className="flex gap-4">
              <button
                onClick={() => mainFileInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-surface-border hover:border-accent/50 rounded-2xl py-6 text-sm text-ink-muted hover:text-ink transition-all"
              >
                <Plus className="w-4 h-4" />
                Add slide
              </button>
              <button
                onClick={() => pptxFileInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-surface-border hover:border-accent/50 rounded-2xl py-6 text-sm text-ink-muted hover:text-ink transition-all"
              >
                <Upload className="w-4 h-4" />
                Import PPTX
              </button>
            </div>
          </div>
        )}

        {/* Slides */}
        {slides.length > 0 && (
          <div className="flex flex-col gap-4">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                draggable
                onDragStart={e => handleDragStart(e, slide.id)}
                onDragOver={e => e.preventDefault()}
                onDrop={e => handleDropOnSlide(e, slide.id)}
                className="bg-surface-card border border-surface-border rounded-2xl overflow-hidden"
              >
                {/* Card header */}
                <div className="flex items-center gap-3 px-4 py-2.5 border-b border-surface-border bg-surface/40">
                  <GripVertical className="w-4 h-4 text-ink-dim cursor-grab flex-shrink-0" />
                  <span className="text-xs font-mono text-ink-dim w-5">{String(idx + 1).padStart(2, '0')}</span>
                  <input
                    value={slide.title}
                    onChange={e => setSlides(prev => prev.map(s => s.id === slide.id ? { ...s, title: e.target.value } : s))}
                    className="flex-1 bg-transparent text-sm font-medium text-ink focus:outline-none min-w-0"
                    placeholder="Slide title…"
                  />
                  {slide.audioBlob && <span className="text-xs text-accent-light flex-shrink-0">✓ Voice ready</span>}
                  <button onClick={() => duplicateSlide(slide.id)} className="text-ink-dim hover:text-accent transition-colors flex-shrink-0" title="Duplicate slide">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => removeSlide(slide.id)} className="text-ink-dim hover:text-red-400 transition-colors flex-shrink-0" title="Delete slide">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Image strip */}
                <div className="px-4 pt-3 pb-1">
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                    {slide.images.map(img => (
                      <div key={img.id} className="relative flex-shrink-0 w-24 h-16 rounded-lg overflow-hidden group border border-surface-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.url} alt="" className="w-full h-full object-cover" />
                        {slide.images.length > 1 && (
                          <button
                            onClick={() => removeImageFromSlide(slide.id, img.id)}
                            className="absolute top-1 right-1 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {/* Upload images */}
                    <button
                      onClick={() => triggerAddToSlide(slide.id)}
                      className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-surface-border hover:border-accent/50 flex flex-col items-center justify-center gap-1 transition-all text-ink-dim hover:text-ink"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="text-xs">Upload</span>
                    </button>
                    {/* Find images via AI */}
                    <button
                      onClick={() => setImageSearchSlideId(id => id === slide.id ? null : slide.id)}
                      className={`flex-shrink-0 w-24 h-16 rounded-lg border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                        imageSearchSlideId === slide.id
                          ? 'border-accent bg-accent/10 text-accent-light'
                          : 'border-dashed border-surface-border hover:border-accent/50 text-ink-dim hover:text-ink'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                      <span className="text-xs">Find</span>
                    </button>
                  </div>
                  {slide.images.length > 1 && (
                    <p className="text-xs text-ink-dim mb-1">{slide.images.length} images — will rotate during narration</p>
                  )}
                </div>

                {/* Image search panel */}
                {imageSearchSlideId === slide.id && (
                  <ImageSearch
                    script={slide.script}
                    title={slide.title}
                    orientation={pexelsOrientation}
                    onAdd={urls => addFoundImagesToSlide(slide.id, urls)}
                    onClose={() => setImageSearchSlideId(null)}
                  />
                )}

                {/* Script */}
                <div className="px-4 pb-4 flex flex-col gap-2">
                  <textarea
                    value={slide.script}
                    onChange={e => updateScript(slide.id, e.target.value)}
                    placeholder="Write narration for this slide…"
                    rows={3}
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-sm text-ink leading-relaxed focus:outline-none focus:border-accent resize-none placeholder-ink-dim"
                  />
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <select
                        value={slide.tone.id}
                        onChange={e => setSlides(prev => prev.map(s => s.id === slide.id ? { ...s, tone: getToneById(e.target.value), audioBlob: null } : s))}
                        className="appearance-none w-full bg-surface-card border border-surface-border text-xs text-ink rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:border-accent cursor-pointer"
                        title="Tone for this slide"
                      >
                        {TONES.map(t => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-muted pointer-events-none" />
                    </div>
                    <div className="relative flex-1">
                      <select
                        value={slide.voiceOverride ?? ''}
                        onChange={e => setSlides(prev => prev.map(s => s.id === slide.id ? { ...s, voiceOverride: e.target.value || undefined, audioBlob: null } : s))}
                        className="appearance-none w-full bg-surface-card border border-surface-border text-xs text-ink rounded-lg pl-2 pr-6 py-1.5 focus:outline-none focus:border-accent cursor-pointer"
                        title="Voice for this slide (leave blank to use global)"
                      >
                        <option value="">Global voice</option>
                        {VOICE_POOL.map(v => (
                          <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-muted pointer-events-none" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="text-xs text-ink-muted w-12 flex-shrink-0">Speed</label>
                    <input
                      type="range"
                      min="0.25"
                      max="4"
                      step="0.25"
                      value={slide.speed}
                      onChange={e => setSlides(prev => prev.map(s => s.id === slide.id ? { ...s, speed: parseFloat(e.target.value), audioBlob: null } : s))}
                      className="flex-1 h-2 bg-surface-card border border-surface-border rounded cursor-pointer"
                      title={`Speed: ${slide.speed.toFixed(2)}x`}
                    />
                    <span className="text-xs text-ink w-10 text-right">{slide.speed.toFixed(2)}x</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => generateAudio(slide.id)}
                      disabled={!slide.script.trim() || slide.isGenerating}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-surface-border hover:border-accent disabled:opacity-40 text-xs rounded-lg font-medium transition-all"
                    >
                      {slide.isGenerating
                        ? <><Loader2 className="w-3 h-3 animate-spin" /><span>Generating…</span></>
                        : <><Mic className="w-3 h-3" /><span>{slide.audioBlob ? 'Regenerate' : 'Generate voice'}</span></>}
                    </button>
                    {slide.audioBlob && (
                      <button
                        onClick={() => togglePreview(slide.id, slide.audioBlob)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-surface-border hover:border-accent text-xs rounded-lg font-medium transition-all"
                      >
                        {previewingId === slide.id
                          ? <><Pause className="w-3 h-3" /><span>Stop</span></>
                          : <><Play className="w-3 h-3 ml-0.5" /><span>Preview</span></>}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Add slide */}
            <div className="flex gap-4">
              <button
                onClick={() => mainFileInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-surface-border hover:border-accent/50 rounded-2xl py-6 text-sm text-ink-muted hover:text-ink transition-all"
              >
                <Plus className="w-4 h-4" />
                Add slide
              </button>
              <button
                onClick={() => pptxFileInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-surface-border hover:border-accent/50 rounded-2xl py-6 text-sm text-ink-muted hover:text-ink transition-all"
              >
                <Upload className="w-4 h-4" />
                Import PPTX
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Progress bar */}
      {slides.length > 0 && (
        <div className="sticky bottom-0 bg-surface/95 backdrop-blur border-t border-surface-border">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
            <div className="flex-1 bg-surface-border rounded-full h-1.5">
              <div
                className="bg-accent h-1.5 rounded-full transition-all"
                style={{ width: `${slides.length ? (readyCount / slides.length) * 100 : 0}%` }}
              />
            </div>
            <span className="text-xs text-ink-muted flex-shrink-0">
              {readyCount}/{slides.length} slides ready
            </span>
          </div>
        </div>
      )}

      <input ref={mainFileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleMainInput} />
      <input ref={slideFileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleSlideInput} />
      <input ref={pptxFileInputRef} type="file" accept=".pptx" className="hidden" onChange={handlePptxInput} />
      <textarea ref={pasteInputRef} className="hidden" />
    </div>
  );
}
