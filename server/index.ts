import { existsSync } from 'node:fs'
import { createApp } from './app'
import { loadConfig } from './config'

if (existsSync('.env')) process.loadEnvFile('.env')

const config = loadConfig()
createApp(config, { staticDir: process.env.STATIC_DIR }).listen(config.port, () => {
  console.log(`Server ready on http://localhost:${config.port}`)
  console.log(
    config.provider
      ? `AI connected: ${config.provider.name} (${config.provider.model})`
      : 'AI not connected: no key in .env. Demo mode works; the real tutor and checker are off.',
  )
})
