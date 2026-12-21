import { createApp } from './app'
import { loadConfig } from './config'

/** The same server, started by Vercel for each request instead of listening on a port. */
const app = createApp(
  loadConfig({
    TRUST_PROXY: '1',
    // The public site on GitHub Pages uses this server for its AI.
    ALLOWED_ORIGINS: 'https://anasmsa354.github.io',
    ...process.env,
  }),
  { staticDir: '/none' }, // Vercel serves the website files itself
)
export default app
