// Dev proxy: /api/ai → the Eventory AI server (server/main.ts). The port comes from
// AI_SERVER_PORT (default 3100), so two copies of the app can run side by side.
const port = process.env.AI_SERVER_PORT || '3100';
const passkeyPort = process.env.PASSKEY_PORT || '4315';
// Stripe test checkout (server/stripe/main.mts), started by `npm run dev` when .env.local has a key.
const stripePort = process.env.STRIPE_PORT || '4242';

export default {
  '/api/passkeys/**': {
    target: `http://127.0.0.1:${passkeyPort}`,
    secure: false,
  },
  '/api/stripe/**': {
    target: `http://127.0.0.1:${stripePort}`,
    secure: false,
  },
  '/api/ai': {
    target: `http://localhost:${port}`,
    secure: false,
    changeOrigin: true,
    timeout: 240000,
    proxyTimeout: 240000,
  },
};
