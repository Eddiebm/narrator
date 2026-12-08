export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { createCheckoutSession } from '@/lib/stripe-server';

export async function POST(req: NextRequest) {
  try {
    const { userId, email, tier } = (await req.json()) as {
      userId: string;
      email: string;
      tier: 'pro' | 'business';
    };

    if (!userId || !email || !tier) {
      return NextResponse.json({ error: 'Missing userId, email, or tier' }, { status: 400 });
    }

    // Create checkout session
    const origin = req.headers.get('origin') || 'https://narrator-two.vercel.app';
    const session = await createCheckoutSession(
      userId,
      email,
      tier,
      `${origin}/checkout/success`,
      `${origin}/checkout/cancel`
    );

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('Checkout error:', err);
    return NextResponse.json({ error: 'Checkout creation failed' }, { status: 500 });
  }
}
