import Stripe from 'stripe';

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  return new Stripe(key);
}

const PRICES = {
  pro: process.env.STRIPE_PRICE_PRO || 'price_1234pro',
  business: process.env.STRIPE_PRICE_BUSINESS || 'price_1234business',
};

export async function createCheckoutSession(
  userId: string,
  email: string,
  tier: 'pro' | 'business',
  successUrl: string,
  cancelUrl: string
) {
  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      customer_email: email,
      payment_method_types: ['card'],
      line_items: [
        {
          price: PRICES[tier],
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      client_reference_id: userId,
      metadata: {
        userId,
        tier,
      },
    });

    return session;
  } catch (err) {
    console.error('Stripe checkout error:', err);
    throw err;
  }
}

export async function createCustomer(email: string, metadata?: Record<string, string>) {
  try {
    const stripe = getStripe();
    const customer = await stripe.customers.create({
      email,
      metadata,
    });
    return customer;
  } catch (err) {
    console.error('Stripe customer creation error:', err);
    throw err;
  }
}

export async function getCustomerById(customerId: string) {
  try {
    const stripe = getStripe();
    const customer = await stripe.customers.retrieve(customerId);
    return customer;
  } catch (err) {
    console.error('Stripe customer retrieval error:', err);
    throw err;
  }
}

export async function getSubscriptionsByCustomerId(customerId: string) {
  try {
    const stripe = getStripe();
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    });
    return subscriptions.data;
  } catch (err) {
    console.error('Stripe subscriptions retrieval error:', err);
    return [];
  }
}

export async function cancelSubscription(subscriptionId: string) {
  try {
    const stripe = getStripe();
    const subscription = await stripe.subscriptions.cancel(subscriptionId);
    return subscription;
  } catch (err) {
    console.error('Stripe cancel subscription error:', err);
    throw err;
  }
}

export function constructWebhookEvent(body: Buffer | string, sig: string) {
  try {
    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET || '');
    return event;
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    throw err;
  }
}

// Webhook handlers
export async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const userId = session.client_reference_id;
  const customerId = session.customer as string;
  const subscriptionId = session.subscription as string;

  if (!userId || !customerId) {
    console.error('Missing userId or customerId in checkout session');
    return;
  }

  // Update user in DB with Stripe IDs and tier
  // This will be called from the webhook endpoint
  return { userId, customerId, subscriptionId };
}

export async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;
  const status = subscription.status;

  // Update user subscription status in DB
  return { customerId, status };
}

export async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  // Downgrade user to free tier in DB
  return { customerId };
}
