export const runtime = 'edge';

import { NextRequest } from 'next/server';

const ALLOWED_HOSTS = ['images.pexels.com', 'images.unsplash.com', 'cdn.pixabay.com'];

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('url');
  if (!raw) return new Response('Missing url', { status: 400 });

  let url: URL;
  try { url = new URL(raw); } catch { return new Response('Invalid url', { status: 400 }); }

  if (!ALLOWED_HOSTS.includes(url.hostname)) {
    return new Response('Host not allowed', { status: 403 });
  }

  const upstream = await fetch(raw, { headers: { Referer: 'https://unsplash.com/' } });
  if (!upstream.ok) return new Response('Upstream error', { status: 502 });

  const body = await upstream.arrayBuffer();
  return new Response(body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
