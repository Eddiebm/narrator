import { neon } from '@neondatabase/serverless';

// Lazy init so missing DATABASE_URL only throws at request time
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return neon(url);
}

// TODO: Implement full database integration for:
// - User authentication (replace localStorage)
// - Project storage
// - Export history
// - Usage tracking
// For MVP, using localStorage + Stripe webhooks for basic subscription tracking
