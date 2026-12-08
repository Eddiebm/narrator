export const runtime = 'nodejs';
export const maxDuration = 300;

import { NextRequest, NextResponse } from 'next/server';

interface VideoRequest {
  script: string;
  voice: string;
  speed: number;
  format: 'mp3' | 'mp4';
  imageUrls?: string[];
}

export async function POST(req: NextRequest) {
  try {
    const { videos, userTier } = (await req.json()) as {
      videos: VideoRequest[];
      userTier: 'free' | 'pro' | 'business';
    };

    if (!videos || videos.length === 0) {
      return NextResponse.json({ error: 'No videos provided' }, { status: 400 });
    }

    // Rate limiting by tier
    const limits = {
      free: 5,
      pro: 500,
      business: null,
    };

    const limit = limits[userTier];
    if (limit && videos.length > limit) {
      return NextResponse.json(
        { error: `${userTier} tier limited to ${limit} videos per month` },
        { status: 429 }
      );
    }

    // Process each video
    const results = await Promise.all(
      videos.map(async (video) => {
        try {
          // Generate TTS for each video
          const ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'tts-1',
              input: video.script,
              voice: 'nova', // Map to actual voice
              speed: video.speed,
            }),
          });

          if (!ttsRes.ok) {
            throw new Error(`TTS failed: ${ttsRes.statusText}`);
          }

          const audioBuffer = await ttsRes.arrayBuffer();

          return {
            success: true,
            script: video.script.slice(0, 50) + '...',
            format: video.format,
            audioSize: audioBuffer.byteLength,
          };
        } catch (err) {
          return {
            success: false,
            script: video.script.slice(0, 50) + '...',
            error: err instanceof Error ? err.message : 'Unknown error',
          };
        }
      })
    );

    const successful = results.filter((r) => r.success).length;
    const failed = results.filter((r) => !r.success).length;

    return NextResponse.json({
      status: 'completed',
      total: videos.length,
      successful,
      failed,
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Batch generation failed' },
      { status: 500 }
    );
  }
}
