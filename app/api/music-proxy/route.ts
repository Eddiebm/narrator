export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTS = [
  'www.bensound.com',
  'cdn.pixabay.com',
  'files.freemusicarchive.org',
  'upload.wikimedia.org',
];

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');
  if (!url) return NextResponse.json({ error: 'Missing url' }, { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: 'Invalid url' }, { status: 400 });
  }

  if (!ALLOWED_HOSTS.includes(parsed.hostname)) {
    return NextResponse.json({ error: 'Host not allowed' }, { status: 403 });
  }

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: `https://${parsed.hostname}/` },
  });
  if (!res.ok) return NextResponse.json({ error: `Upstream ${res.status}` }, { status: 502 });

  const buf = await res.arrayBuffer();
  return new NextResponse(buf, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'audio/mpeg',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
