import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiProvider, GenerateOptions } from '../../shared/ai/types'
import { createApp } from '../../server/app'
import { loadConfig } from '../../server/config'
import { AppError, errors } from '../../shared/errors'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3, 4]).toString('base64')
const PDF = Buffer.from('%PDF-1.7 something something').toString('base64')
const HTML = Buffer.from('<html><script>alert(1)</script></html>').toString('base64')

const goodReview = {
  status: 'review_completed',
  overall_evaluation: 'appears_correct',
  summary: 'Views line up.',
  correct_areas: [{ title: 'Views', explanation: 'Aligned.' }],
  issues: [],
  limitations: [],
}
const goodReply = {
  stage: 'diagnose',
  concept: 'Depth',
  known: ['height is shared'],
  gap: null,
  message: 'What do you think?',
  suggested_replies: ['Not sure'],
  reveals_assignment_answer: false,
}

const servers: Server[] = []
afterEach(() => servers.splice(0).forEach((s) => s.close()))

async function start(answers: (object | string | Error)[] | null, env: Record<string, string> = {}) {
  const calls: GenerateOptions[] = []
  const provider: AiProvider | undefined = answers
    ? {
        async generateJson(o) {
          calls.push(structuredClone({ ...o, signal: undefined }) as never)
          const a = answers[Math.min(calls.length - 1, answers.length - 1)]!
          if (a instanceof Error) throw a
          return typeof a === 'string' ? a : JSON.stringify(a)
        },
      }
    : undefined
  const app = createApp(loadConfig(env as NodeJS.ProcessEnv), { provider, staticDir: '/nowhere' })
  const server = createServer(app).listen(0)
  servers.push(server)
  await new Promise((r) => server.once('listening', r))
  const url = `http://localhost:${(server.address() as AddressInfo).port}/api`
  const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
    return { status: r.status, json: (await r.json()) as any, headers: r.headers }
  }
  return { url, post, calls }
}
const reviewBody = (o: object = {}) => ({ file: { mediaType: 'image/png', data: PNG }, category: 'Orthographic Projection', ...o })
const chat = (text = 'help') => ({ messages: [{ role: 'student', text }] })

describe('without an AI key', () => {
  it('says so instead of pretending', async () => {
    const { url, post } = await start(null)
    expect((await (await fetch(`${url}/health`)).json()).ai.configured).toBe(false)
    const r = await post('/tutor', chat())
    expect(r.status).toBe(503)
    expect(r.json.error.code).toBe('AI_NOT_CONFIGURED')
  })
})

describe('drawing review', () => {
  it('returns a validated review and passes the drawing and instructions on', async () => {
    const { post, calls } = await start([goodReview])
    const r = await post('/review', reviewBody({ instructions: 'Use <first-angle>', previousIssues: ['Old issue'] }))
    expect(r.status).toBe(200)
    const parts = calls[0]!.turns[0]!.parts
    expect(parts[0]).toHaveProperty('file.data', PNG)
    expect(JSON.stringify(parts[1])).toContain('‹first-angle>')
    expect(JSON.stringify(parts[1])).toContain('Old issue')
  })
  it('adds the limitation when there are no instructions', async () => {
    const { post } = await start([goodReview])
    expect((await post('/review', reviewBody())).json.limitations[0]).toMatch(/No assignment instructions/)
  })
  it('asks once more after a bad answer, then succeeds', async () => {
    const { post, calls } = await start(['not json', goodReview])
    expect((await post('/review', reviewBody())).status).toBe(200)
    expect(calls).toHaveLength(2)
  })
  it('shows an error, not a broken review, when the answer stays bad', async () => {
    const { post, calls } = await start([{ ...goodReview, correct_areas: [] }])
    const r = await post('/review', reviewBody())
    expect([r.status, r.json.error.code, calls.length]).toEqual([502, 'AI_BAD_OUTPUT', 2])
  })
  it.each([
    ['a page renamed to .png', { mediaType: 'image/png', data: HTML }],
    ['a PDF that claims to be a PNG', { mediaType: 'image/png', data: PDF }],
    ['damaged base64', { mediaType: 'image/png', data: '!!!!not base64 at all!!!!' }],
    ['a locked PDF', { mediaType: 'application/pdf', data: Buffer.from('%PDF-1.7 trailer /Encrypt 5 0 R').toString('base64') }],
  ])('refuses %s', async (_name, file) => {
    const { post, calls } = await start([goodReview])
    const r = await post('/review', reviewBody({ file }))
    expect([r.status, r.json.error.code, calls.length]).toEqual([400, 'BAD_FILE', 0])
  })
  it('refuses unknown file types, categories and huge bodies', async () => {
    const { post } = await start([goodReview])
    expect((await post('/review', reviewBody({ file: { mediaType: 'image/svg+xml', data: PNG } }))).status).toBe(400)
    expect((await post('/review', reviewBody({ category: 'Poetry' }))).status).toBe(400)
    expect((await post('/review', reviewBody({ instructions: 'x'.repeat(16_000_000) }))).status).toBe(413)
    expect((await post('/review', '{broken')).status).toBe(400)
  })
})

describe('tutor', () => {
  it('uses a separate role and keeps notes and context', async () => {
    const { post, calls } = await start([goodReply])
    const issue = { title: 'Side view', location: 'Right', explanation: 'a', why_it_matters: 'b', what_to_review: 'c', hint: 'd', confidence: 'high', region: null }
    const r = await post('/tutor', {
      messages: [
        { role: 'tutor', text: 'Welcome back' },
        { role: 'student', text: 'I took it from the front view' },
      ],
      learner: { stage: 'diagnose', concept: 'Depth', known: ['height is shared'], gap: 'depth transfer' },
      context: { category: 'Technical Drawing', instructions: '', review: { ...goodReview, overall_evaluation: 'partially_correct', issues: [issue] }, focusIssue: 0, drawing: { mediaType: 'application/pdf', data: PDF } },
    })
    expect(r.status).toBe(200)
    const c = calls[0]!
    expect(c.system).toContain('patient university teaching assistant')
    expect(c.system).toContain('"Side view"')
    expect(c.system).toContain('depth transfer')
    expect(c.turns.map((t) => t.role)).toEqual(['user', 'assistant', 'user'])
    expect(c.turns[0]!.parts[0]).toHaveProperty('file.mediaType', 'application/pdf')
  })
  it('asks again when a reply gives the answer away, and falls back to a question', async () => {
    const leak = { ...goodReply, message: 'The depth is 50 mm.', reveals_assignment_answer: true }
    const once = await start([leak, goodReply])
    expect((await once.post('/tutor', chat())).json.message).toBe('What do you think?')
    expect(once.calls[1]!.system).toContain('rejected because it gave away')
    const always = await start([leak])
    const r = await always.post('/tutor', chat('just tell me'))
    expect(r.status).toBe(200)
    expect(r.json.message).not.toContain('50 mm')
  })
  it('refuses a conversation that does not end with the student, and PDFs in chat', async () => {
    const { post } = await start([goodReply])
    expect((await post('/tutor', { messages: [{ role: 'tutor', text: 'hi' }] })).status).toBe(400)
    expect((await post('/tutor', { messages: [{ role: 'student', text: 'x', images: [{ mediaType: 'application/pdf', data: PDF }] }] })).status).toBe(400)
  })
  it('passes on helpful errors and hides internal ones', async () => {
    expect((await (await start([errors.aiBusy()])).post('/tutor', chat())).status).toBe(429)
    const r = await (await start([new Error('secret-key-123 leaked')])).post('/tutor', chat())
    expect(r.status).toBe(500)
    expect(JSON.stringify(r.json)).not.toContain('secret')
  })
})

describe('protection', () => {
  it('refuses other websites but allows its own and listed ones', async () => {
    const { post, url } = await start([goodReply], { ALLOWED_ORIGINS: 'https://mine.example' })
    expect((await post('/tutor', chat(), { Origin: 'https://evil.example' })).status).toBe(403)
    expect((await post('/tutor', chat(), { Origin: new URL(url).origin })).status).toBe(200)
    const ok = await post('/tutor', chat(), { Origin: 'https://mine.example' })
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://mine.example')
  })
  it('limits requests per minute', async () => {
    const { post } = await start([goodReview])
    const codes: number[] = []
    for (let i = 0; i < 10; i++) codes.push((await post('/review', reviewBody())).status)
    expect(codes.filter((c) => c === 429)).toHaveLength(2)
  })
  it('stops at the daily limit, and refused files do not use it up', async () => {
    const { post } = await start([goodReply, goodReply], { DAILY_AI_REQUEST_LIMIT: '1' })
    await post('/review', reviewBody({ file: { mediaType: 'image/png', data: HTML } }))
    expect((await post('/tutor', chat())).status).toBe(200)
    expect((await post('/tutor', chat())).json.error.code).toBe('DAILY_LIMIT')
  })
  it('sends security headers and never caches answers', async () => {
    const { url } = await start([goodReply])
    const h = (await fetch(`${url}/health`)).headers
    expect(h.get('content-security-policy')).toContain("object-src 'none'")
    expect(h.get('cache-control')).toBe('no-store')
    expect(h.get('x-powered-by')).toBeNull()
  })
  it('checks the token with Supabase when sign-in is required', async () => {
    const fake = createServer((req, res) => {
      res.statusCode = req.headers.authorization === 'Bearer good' ? 200 : 401
      res.end('{}')
    }).listen(0)
    servers.push(fake)
    await new Promise((r) => fake.once('listening', r))
    const { post } = await start([goodReply], {
      REQUIRE_SIGN_IN: 'true',
      VITE_SUPABASE_URL: `http://localhost:${(fake.address() as AddressInfo).port}`,
      VITE_SUPABASE_ANON_KEY: 'anon',
    })
    expect((await post('/tutor', chat())).status).toBe(401)
    expect((await post('/tutor', chat(), { Authorization: 'Bearer forged' })).status).toBe(401)
    expect((await post('/tutor', chat(), { Authorization: 'Bearer good' })).status).toBe(200)
  })
  it('refuses to start with sign-in required but no Supabase', () => {
    expect(() => loadConfig({ REQUIRE_SIGN_IN: 'true' } as NodeJS.ProcessEnv)).toThrow()
  })
  it('keeps AppError messages free of the word undefined', () => {
    for (const make of [errors.aiKey, errors.aiDown, errors.tooFast]) expect((make() as AppError).message).not.toContain('undefined')
  })
})
