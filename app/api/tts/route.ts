export const runtime = 'nodejs';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';

const NEURAL_TO_OPENAI: Record<string, string> = {
  'en-US-JennyNeural':        'nova',
  'en-US-ChristopherNeural':  'onyx',
  'en-GB-SoniaNeural':        'shimmer',
  'en-GB-RyanNeural':         'fable',
  'en-AU-NatashaNeural':      'shimmer',
  'en-AU-WilliamNeural':      'echo',
  'en-NG-AbeoNeural':         'echo',
  'en-NG-EzinneNeural':       'nova',
  'en-GH-NanaNeural':         'nova',
  'en-KE-AsiliaNeural':       'shimmer',
  'en-KE-ChilembaNeural':     'alloy',
  'en-ZA-LeahNeural':         'nova',
  'en-ZA-LukeNeural':         'onyx',
};

function chunkScript(text: string, max = 4000): string[] {
  if (text.length <= max) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > max) {
    const slice = remaining.slice(0, max);
    const lastBreak = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
      slice.lastIndexOf('\n'),
    );
    const cutAt = lastBreak > max * 0.5 ? lastBreak + 1 : max;
    chunks.push(remaining.slice(0, cutAt).trim());
    remaining = remaining.slice(cutAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function concatBuffers(buffers: ArrayBuffer[]): Uint8Array {
  const total = buffers.reduce((s, b) => s + b.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const b of buffers) { out.set(new Uint8Array(b), offset); offset += b.byteLength; }
  return out;
}

export async function POST(req: NextRequest) {
  const { script, voice = 'en-GB-SoniaNeural', speed = 1.0 } = await req.json() as {
    script: string;
    voice?: string;
    speed?: number;
  };
  if (!script?.trim()) return NextResponse.json({ error: 'No script' }, { status: 400 });

  if (voice === 'eddie-clone') {
    try {
      const res = await fetch(new URL('/eddie-voice.wav', req.url).toString());
      if (!res.ok) return NextResponse.json({ error: 'Voice file not found' }, { status: 404 });
      const buf = await res.arrayBuffer();
      return new NextResponse(buf, {
        headers: { 'Content-Type': 'audio/wav', 'X-Engine': 'eddie-voice' },
      });
    } catch (err) {
      return NextResponse.json({ error: 'Failed to load voice file' }, { status: 500 });
    }
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'OPENAI_API_KEY not configured' }, { status: 503 });

  const oaiVoice = NEURAL_TO_OPENAI[voice] ?? 'nova';
  const chunks = chunkScript(script);
  const buffers: ArrayBuffer[] = [];

  for (const chunk of chunks) {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'tts-1',
        input: chunk,
        voice: oaiVoice,
        speed: Math.min(Math.max(speed, 0.25), 4.0),
      }),
    });
    const buf = await res.arrayBuffer();
    if (!res.ok) {
      let errBody: { error?: { code?: string; message?: string } } = {};
      try { errBody = JSON.parse(Buffer.from(buf).toString()); } catch { /* ignore */ }
      const msg = errBody?.error?.message ?? `HTTP ${res.status}`;
      return NextResponse.json({ error: `TTS failed: ${msg}` }, { status: 502 });
    }
    buffers.push(buf);
  }

  const audio = concatBuffers(buffers);
  return new NextResponse(audio.buffer as ArrayBuffer, {
    headers: { 'Content-Type': 'audio/mpeg', 'X-Engine': 'openai' },
  });
}
