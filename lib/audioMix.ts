export interface MusicTrack {
  id: string;
  name: string;
  artist: string;
  mood: string;
  url: string;
}

export const MUSIC_LIBRARY: MusicTrack[] = [
  { id: 'acoustic', name: 'Acoustic Breeze', artist: 'Bensound', mood: 'Calm', url: 'https://www.bensound.com/bensound-music/bensound-acousticbreeze.mp3' },
  { id: 'inspiring', name: 'Inspiring', artist: 'Bensound', mood: 'Corporate', url: 'https://www.bensound.com/bensound-music/bensound-inspiring.mp3' },
  { id: 'tenderness', name: 'Tenderness', artist: 'Bensound', mood: 'Soft', url: 'https://www.bensound.com/bensound-music/bensound-tenderness.mp3' },
  { id: 'evolution', name: 'Evolution', artist: 'Bensound', mood: 'Cinematic', url: 'https://www.bensound.com/bensound-music/bensound-evolution.mp3' },
  { id: 'energy', name: 'Energy', artist: 'Bensound', mood: 'Upbeat', url: 'https://www.bensound.com/bensound-music/bensound-energy.mp3' },
  { id: 'tomorrow', name: 'Tomorrow', artist: 'Bensound', mood: 'Hopeful', url: 'https://www.bensound.com/bensound-music/bensound-tomorrow.mp3' },
];

export type MusicSource = { type: 'library'; track: MusicTrack } | { type: 'upload'; file: File; name: string };

async function loadAudioBuffer(
  ctx: AudioContext | OfflineAudioContext,
  source: MusicSource,
): Promise<AudioBuffer> {
  let arrayBuffer: ArrayBuffer;
  if (source.type === 'upload') {
    arrayBuffer = await source.file.arrayBuffer();
  } else {
    const proxyUrl = `/api/music-proxy?url=${encodeURIComponent(source.track.url)}`;
    const res = await fetch(proxyUrl);
    if (!res.ok) throw new Error(`Failed to load track: ${res.status}`);
    arrayBuffer = await res.arrayBuffer();
  }
  return ctx.decodeAudioData(arrayBuffer);
}

function float32ToInt16(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

async function audioBufferToMp3(buffer: AudioBuffer): Promise<Blob> {
  const { Mp3Encoder } = await import('lamejs');
  const numChannels = Math.min(buffer.numberOfChannels, 2);
  const sampleRate = buffer.sampleRate;
  const kbps = 128;
  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);

  const left = float32ToInt16(buffer.getChannelData(0));
  const right = numChannels > 1 ? float32ToInt16(buffer.getChannelData(1)) : undefined;

  const chunkSize = 1152;
  const chunks: Int8Array[] = [];

  for (let i = 0; i < left.length; i += chunkSize) {
    const l = left.subarray(i, i + chunkSize);
    const r = right?.subarray(i, i + chunkSize);
    const buf = encoder.encodeBuffer(l, r);
    if (buf.length > 0) chunks.push(buf);
  }

  const flush = encoder.flush();
  if (flush.length > 0) chunks.push(flush);

  return new Blob(chunks.map(c => c.buffer as ArrayBuffer), { type: 'audio/mpeg' });
}

export async function mixVoiceWithMusic(
  voiceBlobs: Blob[],
  music: MusicSource,
  musicVolume: number,
): Promise<Blob> {
  const tempCtx = new AudioContext();

  const voiceBuffers: AudioBuffer[] = [];
  for (const blob of voiceBlobs) {
    const ab = await blob.arrayBuffer();
    voiceBuffers.push(await tempCtx.decodeAudioData(ab));
  }

  const musicBuffer = await loadAudioBuffer(tempCtx, music);
  await tempCtx.close();

  const sampleRate = voiceBuffers[0]?.sampleRate ?? 44100;
  const totalDuration = voiceBuffers.reduce((s, b) => s + b.duration, 0);
  const totalFrames = Math.ceil(sampleRate * totalDuration);

  const offCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  // Voice at full volume, sequenced
  let timeOffset = 0;
  for (const vbuf of voiceBuffers) {
    const src = offCtx.createBufferSource();
    src.buffer = vbuf;
    const gain = offCtx.createGain();
    gain.gain.value = 1.0;
    src.connect(gain);
    gain.connect(offCtx.destination);
    src.start(timeOffset);
    timeOffset += vbuf.duration;
  }

  // Music looped at user-chosen volume
  const musicGain = offCtx.createGain();
  musicGain.gain.value = musicVolume;
  musicGain.connect(offCtx.destination);

  let musicOffset = 0;
  while (musicOffset < totalDuration) {
    const src = offCtx.createBufferSource();
    src.buffer = musicBuffer;
    src.connect(musicGain);
    src.start(musicOffset);
    musicOffset += musicBuffer.duration;
  }

  const rendered = await offCtx.startRendering();
  return audioBufferToMp3(rendered);
}
