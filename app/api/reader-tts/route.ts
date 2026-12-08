export const runtime = 'nodejs';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';

const NEURAL_TO_OPENAI: Record<string, string> = {
  'en-US-JennyNeural':       'nova',
  'en-US-ChristopherNeural': 'onyx',
  'en-GB-SoniaNeural':       'shimmer',
  'en-GB-RyanNeural':        'fable',
  'en-AU-NatashaNeural':     'shimmer',
  'en-AU-WilliamNeural':     'echo',
  'en-NG-AbeoNeural':        'echo',
  'en-NG-EzinneNeural':      'nova',
  'en-GH-NanaNeural':        'nova',
  'en-KE-AsiliaNeural':      'shimmer',
  'en-KE-ChilembaNeural':    'alloy',
  'en-ZA-LeahNeural':        'nova',
  'en-ZA-LukeNeural':        'onyx',
};

const OPENAI_VOICES = new Set(['nova', 'shimmer', 'alloy', 'echo', 'onyx', 'fable']);

function resolveOpenAIVoice(voice: string): string {
  if (OPENAI_VOICES.has(voice)) return voice;
  return NEURAL_TO_OPENAI[voice] ?? 'nova';
}

function voiceToLang(voice: string): string {
  if (voice.startsWith('en-AU')) return 'en-au';
  if (voice.startsWith('en-ZA')) return 'en-za';
  if (voice.startsWith('en-GB') || voice.startsWith('en-NG') || voice.startsWith('en-GH') || voice.startsWith('en-KE')) return 'en-gb';
  return 'en-us';
}

function chunkText(text: string, max = 190): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > max) {
      if (current) chunks.push(current);
      current = word.length > max ? word.slice(0, max) : word;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [''];
}

async function fetchGoogleChunk(text: string, lang: string): Promise<ArrayBuffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${lang}&client=tw-ob`;
  const r = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Referer': 'https://translate.google.com/',
    },
  });
  if (!r.ok) throw new Error(`Google TTS ${r.status}`);
  return r.arrayBuffer();
}

function concatBuffers(buffers: ArrayBuffer[]): Uint8Array {
  const total = buffers.reduce((s, b) => s + b.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const b of buffers) { out.set(new Uint8Array(b), offset); offset += b.byteLength; }
  return out;
}

export async function POST(req: NextRequest) {
  const { text, voice = 'nova', speed = 1.0 } = await req.json() as { text: string; voice?: string; speed?: number };
  if (!text?.trim()) return NextResponse.json({ error: 'No text' }, { status: 400 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    const oaiVoice = resolveOpenAIVoice(voice);
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'tts-1',
        input: text.slice(0, 4096),
        voice: oaiVoice,
        speed: Math.min(Math.max(speed, 0.25), 4.0),
      }),
    });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      return new NextResponse(buf, { headers: { 'Content-Type': 'audio/mpeg', 'X-Engine': 'openai' } });
    }
    // Only fall through to Google on quota/rate-limit errors
    let errBody: { error?: { code?: string } } = {};
    try { errBody = JSON.parse(Buffer.from(await res.arrayBuffer()).toString()); } catch { /* ignore */ }
    const code = errBody?.error?.code ?? '';
    if (!['insufficient_quota', 'rate_limit_exceeded'].includes(code)) {
      return NextResponse.json({ error: `TTS failed: ${code || res.status}` }, { status: 502 });
    }
    // quota/rate-limit — fall through to Google
  }

  // Fallback: Google Translate TTS
  try {
    const lang = voiceToLang(voice);
    const chunks = chunkText(text.slice(0, 4096));
    const buffers: ArrayBuffer[] = [];
    for (const c of chunks) buffers.push(await fetchGoogleChunk(c, lang));
    const audio = concatBuffers(buffers);
    return new NextResponse(audio.buffer as ArrayBuffer, {
      headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Engine': 'google-tts' },
    });
  } catch (err) {
    return NextResponse.json({ error: `TTS failed: ${err instanceof Error ? err.message : 'unknown'}` }, { status: 502 });
  }
}
