import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

/** Uses an installed Chrome or Edge. Set CHROME_PATH if it is somewhere unusual. */
export const launch = async () => {
  const path = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p))
  if (path) return chromium.launch({ executablePath: path, args: ['--no-sandbox'] })
  return chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }))
}

let port = 8900
/** Starts the built server with exactly these settings. Nothing is read from your .env. */
export async function startApp(env) {
  const p = port++
  const child = spawn(process.execPath, ['dist-server/index.js'], {
    env: { ...process.env, AI_PROVIDER: '', OPENROUTER_API_KEY: '', GROQ_API_KEY: '', GEMINI_API_KEY: '', ANTHROPIC_API_KEY: '', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', REQUIRE_SIGN_IN: '', ...env, PORT: String(p) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (d) => (log += d))
  child.stderr.on('data', (d) => (log += d))
  for (let i = 0; !log.includes('Server ready'); i++) {
    if (i > 100) throw new Error(`Server did not start:\n${log}`)
    await new Promise((r) => setTimeout(r, 100))
  }
  return { url: `http://localhost:${p}`, stop: () => child.kill(), log: () => log }
}

const readJson = async (req) => {
  let s = ''
  for await (const c of req) s += c
  return s ? JSON.parse(s) : null
}

/**
 * Stands in for the AI company's web address and speaks both real wire formats.
 * The app's own server, prompts, SDKs and validation all run for real. Only the "thinking" is canned.
 */
export async function fakeAi() {
  const calls = []
  const queue = [] // next answers: an object, a string, or { status }
  const server = createServer(async (req, res) => {
    const body = await readJson(req)
    const gemini = req.url.includes(':generateContent')
    const groq = req.url.includes('/chat/completions')
    calls.push({ url: req.url, headers: req.headers, body, gemini })
    const next = queue.shift() ?? { status: 500 }
    const send = (code, json) => {
      res.statusCode = code
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(json))
    }
    if (next.delay) await new Promise((r) => setTimeout(r, next.delay))
    if (next.status) return send(next.status, { error: { code: next.status, message: 'fake failure', type: 'api_error' } })
    const text = typeof next.answer === 'string' ? next.answer : JSON.stringify(next.answer)
    send(
      200,
      groq
        ? { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: text } }] }
        : gemini
        ? { candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }] }
        : { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } },
    )
  }).listen(0)
  await new Promise((r) => server.once('listening', r))
  return { url: `http://localhost:${server.address().port}`, calls, queue, stop: () => server.close() }
}

/** A tiny stand-in for Supabase: sign-in, and tables that filter by user as row level security would. */
export async function fakeSupabase(port) {
  const users = { 'sara@example.com': { id: '11111111-1111-4111-8111-111111111111', password: 'test-pass-1' }, 'omar@example.com': { id: '22222222-2222-4222-8222-222222222222', password: 'test-pass-2' } }
  const rows = { conversations: [], reviews: [] }
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = (id) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.sig`
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x')
    for (const [k, v] of Object.entries({ 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' })) res.setHeader(k, v)
    res.setHeader('access-control-allow-headers', req.headers['access-control-request-headers'] ?? '*')
    if (req.method === 'OPTIONS') return res.end()
    const body = await readJson(req)
    const sub = (() => {
      try {
        return JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).sub
      } catch {
        return null
      }
    })()
    const send = (code, json) => ((res.statusCode = code), res.end(JSON.stringify(json)))
    if (u.pathname === '/auth/v1/token') {
      const user = users[body.email]
      if (!user || user.password !== body.password) return send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      return send(200, { access_token: token(user.id), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: user.id, email: body.email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' } })
    }
    if (u.pathname === '/auth/v1/user') return sub ? send(200, { id: sub }) : send(401, {})
    if (u.pathname === '/auth/v1/logout') return send(200, {})
    const table = rows[u.pathname.split('/').pop()]
    if (!table) return send(404, {})
    const id = u.searchParams.get('id')?.replace('eq.', '')
    const mine = table.filter((r) => r.user_id === sub && (!id || r.id === id))
    if (req.method === 'GET') return send(200, mine.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((r) => ({ data: r.data })))
    if (req.method === 'POST') {
      const i = table.findIndex((r) => r.id === body.id)
      if (i >= 0) table[i] = body
      else table.push(body)
      return send(201, [{ id: body.id }])
    }
    if (req.method === 'DELETE') {
      mine.forEach((r) => table.splice(table.indexOf(r), 1))
      return send(200, mine.map((r) => ({ id: r.id })))
    }
    send(405, {})
  }).listen(port)
  await new Promise((r) => server.once('listening', r))
  return { rows, stop: () => server.close() }
}
