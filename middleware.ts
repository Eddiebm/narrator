import { NextRequest, NextResponse } from 'next/server';

/**
 * Simple edge rate limiter.
 *
 * Uses a module-level Map that persists for the lifetime of a single edge isolate
 * (typically seconds to minutes per Vercel region). Not globally consistent across
 * all edge nodes, but catches burst abuse from a single IP on the same node.
 *
 * For production-grade global rate limiting, add Upstash Redis.
 */

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

// Route-specific limits: [maxRequests, windowMs]
const LIMITS: Record<string, [number, number]> = {
  '/api/generate':   [10, 60_000],   // 10 per minute
  '/api/refine':     [30, 60_000],   // 30 per minute
  '/api/podcast-gen':[5,  60_000],   // 5 per minute
  '/api/tts':        [30, 60_000],   // 30 per minute
  '/api/translate':  [20, 60_000],   // 20 per minute
  '/api/parse':      [20, 60_000],   // 20 per minute
};

function getIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const limit = Object.entries(LIMITS).find(([route]) => pathname.startsWith(route));
  if (!limit) return NextResponse.next();

  const [route, [max, windowMs]] = limit;
  const ip = getIp(req);
  const key = `${ip}:${route}`;
  const now = Date.now();

  let win = windows.get(key);
  if (!win || now > win.resetAt) {
    win = { count: 0, resetAt: now + windowMs };
    windows.set(key, win);
  }

  win.count++;

  if (win.count > max) {
    return new NextResponse(
      JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(Math.ceil((win.resetAt - now) / 1000)),
        },
      }
    );
  }

  // Periodically clean up stale windows to avoid memory growth
  if (windows.size > 5000) {
    for (const [k, w] of windows) {
      if (now > w.resetAt) windows.delete(k);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/generate', '/api/refine', '/api/podcast-gen', '/api/tts', '/api/translate', '/api/parse'],
};
