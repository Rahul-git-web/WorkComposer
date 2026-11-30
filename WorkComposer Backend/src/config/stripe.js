import Stripe from "stripe";

const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

export const isStripeConfigured = Boolean(secretKey);

const createStripeNotConfiguredError = () => {
  const error = new Error(
    "Stripe is not configured: set STRIPE_SECRET_KEY to enable billing.",
  );
  error.status = 503;
  error.statusCode = 503;
  error.code = "STRIPE_NOT_CONFIGURED";
  return error;
};

// The Stripe SDK throws at construction time when no API key is provided,
// which used to crash the whole server on import. Without a key, export a
// stand-in that fails only when billing code actually touches Stripe.
const unconfiguredStripe = new Proxy(
  {},
  {
    get(_target, property) {
      // Keep the stand-in from looking like a thenable or a Stripe instance
      // to code that merely inspects it.
      if (property === "then" || typeof property === "symbol") {
        return undefined;
      }
      throw createStripeNotConfiguredError();
    },
  },
);

if (!isStripeConfigured) {
  console.warn(
    "[Stripe] STRIPE_SECRET_KEY is not set; billing endpoints will return 503.",
  );
}

const stripe = isStripeConfigured ? new Stripe(secretKey) : unconfiguredStripe;

export default stripe;
