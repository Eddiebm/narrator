export const runtime = 'edge';

import { NextRequest } from 'next/server';

interface UnsplashPhoto {
  id: string;
  alt_description: string | null;
  user: { name: string };
  urls: { regular: string; small: string };
}

export async function GET(req: NextRequest) {
  const apiKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!apiKey) return Response.json({ error: 'UNSPLASH_ACCESS_KEY not configured' }, { status: 503 });

  const q = req.nextUrl.searchParams.get('q');
  const orientation = req.nextUrl.searchParams.get('orientation') ?? 'landscape';
  if (!q?.trim()) return Response.json({ photos: [] });

  const res = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=15&orientation=${orientation}`,
    { headers: { Authorization: `Client-ID ${apiKey}` } },
  );

  if (!res.ok) return Response.json({ error: 'Unsplash error' }, { status: 502 });

  const data = (await res.json()) as { results: UnsplashPhoto[] };
  return Response.json({
    photos: data.results.map((p, i) => ({
      id: i,
      url: p.urls.regular,
      thumb: p.urls.small,
      alt: p.alt_description || q,
      photographer: p.user.name,
    })),
  });
}
