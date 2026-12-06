import Stripe from 'stripe';

let stripeClient: Stripe | null = null;

/**
 * Lazily initializes Stripe so non-payment routes (like health checks)
 * can still run before STRIPE_SECRET_KEY is configured locally.
 */
export function getStripeClient(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }

  return stripeClient;
}
