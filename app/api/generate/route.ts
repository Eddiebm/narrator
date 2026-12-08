export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';
import type { ParsedSlide, PresentationStyle } from '@/lib/types';

export const maxDuration = 120;

const STYLE_PROMPTS: Record<PresentationStyle, string> = {
  professional:
    'Polished, confident, and authoritative. Clear structure. Suitable for boardrooms and investor audiences.',
  storytelling:
    'Narrative-driven with emotional resonance. Uses anecdotes, vivid imagery, and a story arc. Builds to a point.',
  technical:
    'Precise and evidence-based. Uses specific numbers and terminology. Explains mechanisms, not just outcomes.',
  conversational:
    'Warm and accessible, like explaining to a smart friend. Uses everyday language and rhetorical questions.',
};

const PROMPT = (style: PresentationStyle, content: string) => `You are a world-class presentation narrator. Write a spoken voiceover for this slide (30–60 seconds when read aloud).

Style: ${STYLE_PROMPTS[style]}

Rules:
- Write for the ear, not the eye — complete sentences, natural rhythm
- Synthesise the content into a compelling narrative; don't just read bullets aloud
- No "In this slide…", "As you can see…", or meta-commentary
- End with forward momentum that sets up the next point

Slide content:
${content}

Return only the narration text. No labels, no quotes.`;

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateWithOpenAI(content: string, style: PresentationStyle, apiKey: string): Promise<string | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 800,
        messages: [{ role: 'user', content: PROMPT(style, content) }],
      }),
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('retry-after');
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : (attempt + 1) * 8000;
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      // Non-rate-limit error — don't retry
      return null;
    }

    const data = await res.json();
    return data.choices[0].message.content?.trim() ?? '';
  }

  // Exhausted OpenAI retries — signal caller to fall through
  return null;
}

async function generateWithOpenRouter(content: string, style: PresentationStyle, apiKey: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        max_tokens: 800,
        messages: [{ role: 'user', content: PROMPT(style, content) }],
      }),
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('retry-after');
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : (attempt + 1) * 8000;
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenRouter ${res.status}: ${text}`);
    }

    const data = await res.json();
    return data.choices[0].message.content?.trim() ?? '';
  }

  return NextResponse.json(
    { error: 'Rate limited — please wait a moment and retry.' },
    { status: 429 }
  ) as never;
}

export async function POST(request: NextRequest) {
  try {
    const { slide, style = 'professional' } = (await request.json()) as {
      slide: ParsedSlide;
      style: PresentationStyle;
    };

    const content = [
      slide.title ? `Title: ${slide.title}` : '',
      slide.body.length ? `Slide content:\n${slide.body.join('\n')}` : '',
      slide.notes ? `Speaker notes:\n${slide.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    if (!content.trim()) return NextResponse.json({ script: '' });

    const openaiKey = process.env.OPENAI_API_KEY;
    const openrouterKey = process.env.OPENROUTER_API_KEY;

    // Try OpenAI first; null means rate-limited or error → fall through
    if (openaiKey) {
      const script = await generateWithOpenAI(content, style, openaiKey);
      if (script !== null) return NextResponse.json({ script });
    }

    // Fall through to OpenRouter
    if (!openrouterKey) {
      return NextResponse.json({ error: 'Rate limited — please wait a moment and retry.' }, { status: 429 });
    }

    const script = await generateWithOpenRouter(content, style, openrouterKey);
    return NextResponse.json({ script });

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes('429') || message.includes('Rate limited') ? 429 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
