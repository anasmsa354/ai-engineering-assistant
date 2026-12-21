// Builds the site in the folder layout that Vercel expects (Build Output API v3).
import { execSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

const out = '.vercel/output'
const fn = `${out}/functions/api.func`
const run = (c) => execSync(c, { stdio: 'inherit' })

rmSync(out, { recursive: true, force: true })
run('npm run typecheck')
run('npx vite build')
mkdirSync(fn, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })
run(`npx esbuild server/vercel.ts --bundle --platform=node --target=node22 --format=cjs --footer:js="module.exports=module.exports.default" --outfile=${fn}/index.js`)
writeFileSync(`${fn}/package.json`, '{"type":"commonjs"}')
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.js', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 120 }))
writeFileSync(
  `${out}/config.json`,
  JSON.stringify({
    version: 3,
    routes: [
      { src: '/(.*)', headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }, continue: true },
      { src: '/api/(.*)', dest: '/api' },
      { handle: 'filesystem' },
      { src: '/(.*)', dest: '/index.html' },
    ],
  }),
)
