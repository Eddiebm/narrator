export const runtime = 'edge';

import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not set');

  const { script, title } = (await req.json()) as { script?: string; title?: string };
  const text = [title, script].filter(Boolean).join('\n').slice(0, 600);
  if (!text.trim()) return Response.json({ queries: [] });

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'openai/gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'Return exactly 3 concise stock-photo search queries (2–4 words each) that would find great images to illustrate the given narration. Reply with ONLY a JSON array of 3 strings, no explanation.',
        },
        { role: 'user', content: text },
      ],
      max_tokens: 80,
      temperature: 0.3,
    }),
  });

  if (!res.ok) return Response.json({ error: 'LLM error' }, { status: 502 });

  const json = await res.json() as { choices?: { message?: { content?: string } }[] };
  try {
    const queries = JSON.parse(json.choices?.[0]?.message?.content ?? '[]') as string[];
    return Response.json({ queries: queries.slice(0, 3) });
  } catch {
    return Response.json({ queries: [] });
  }
}
