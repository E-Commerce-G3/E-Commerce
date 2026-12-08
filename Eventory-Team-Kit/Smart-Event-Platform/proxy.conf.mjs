// Dev proxy: /api/ai → the Eventory AI server (server/main.ts). The port comes from
// AI_SERVER_PORT (default 3100), so two copies of the app can run side by side.
const port = process.env.AI_SERVER_PORT || '3100';

export default {
  '/api/ai': {
    target: `http://localhost:${port}`,
    secure: false,
    changeOrigin: true,
    timeout: 240000,
    proxyTimeout: 240000,
  },
};
