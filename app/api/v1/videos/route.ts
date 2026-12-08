export const runtime = 'nodejs';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';

interface CreateVideoRequest {
  slides: {
    script: string;
    voice: string;
    speed: number;
    imageUrl?: string;
  }[];
  format: '16:9' | '1:1' | '4:5' | '9:16';
  exportFormat: 'mp4' | 'mp3';
  title?: string;
  webhookUrl?: string;
}

export async function POST(req: NextRequest) {
  try {
    // Check for API key (from X-API-Key header)
    const apiKey = req.headers.get('X-API-Key');
    if (!apiKey || !process.env.API_KEYS?.split(',').includes(apiKey)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as CreateVideoRequest;

    // Validate input
    if (!body.slides || body.slides.length === 0) {
      return NextResponse.json({ error: 'No slides provided' }, { status: 400 });
    }

    if (body.slides.length > 50) {
      return NextResponse.json(
        { error: 'Maximum 50 slides per video' },
        { status: 400 }
      );
    }

    // For MVP, return a job ID and process async
    const jobId = 'job_' + Math.random().toString(36).slice(2, 9);

    // TODO: Queue the video generation job
    // For now, just return the job ID
    if (body.webhookUrl) {
      // TODO: POST to webhookUrl when done
    }

    return NextResponse.json({
      status: 'queued',
      jobId,
      slides: body.slides.length,
      format: body.format,
      exportFormat: body.exportFormat,
      estimatedTime: '2-5 minutes',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Video creation failed' },
      { status: 500 }
    );
  }
}

// Get job status
export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get('jobId');

  if (!jobId) {
    return NextResponse.json({ error: 'No jobId provided' }, { status: 400 });
  }

  // TODO: Look up job status from queue
  return NextResponse.json({
    jobId,
    status: 'processing', // pending, processing, completed, failed
    progress: 45,
    downloadUrl: null,
  });
}
