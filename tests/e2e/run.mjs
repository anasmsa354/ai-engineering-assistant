// Full browser tests of every main workflow. Run with: npm run test:e2e
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { fakeAi, fakeSupabase, launch, startApp } from './helpers.mjs'

const issue = (title, confidence, region = null) => ({
  title, location: 'Side view, right', explanation: 'It looks narrower than the top view.', why_it_matters: 'Both show the same depth.',
  what_to_review: 'Transferring depth.', hint: 'Which other view shows depth?', confidence, region,
})
const REVIEW = {
  status: 'review_completed', overall_evaluation: 'partially_correct', summary: 'The front and top views agree. Two areas need another look.',
  correct_areas: [{ title: 'Front view', explanation: 'Edges line up with the top view.' }],
  issues: [issue('Depth may not agree', 'high', { page: 1, x: 560, y: 90, width: 160, height: 300 }), issue('Hole may need a size', 'medium')],
  limitations: ['Small text is hard to read.'],
}
const BETTER = { ...REVIEW, summary: 'The depth now looks resolved.', issues: [issue('Hole may need a size', 'medium')] }
const reply = (message, extra = {}) => ({ stage: 'diagnose', concept: 'Depth', known: [], gap: 'Where depth comes from', message, suggested_replies: ['From the top view', 'I am not sure'], reveals_assignment_answer: false, ...extra })

let passed = 0
const failures = []
const test = async (name, fn) => {
  try {
    await fn()
    passed++
    console.log(`  ok    ${name}`)
  } catch (e) {
    failures.push(name)
    console.log(`  FAIL  ${name}\n        ${String(e.stack ?? e).split('\n').slice(0, 6).join('\n        ')}`)
  }
}

// Build a guest version of the site for the tests, whatever is in your .env.
const buildSite = (outDir, env) => execSync(`npx vite build --outDir ${outDir} --logLevel error`, { env: { ...process.env, ...env }, stdio: 'inherit' })
buildSite('dist-e2e/guest', { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' })
process.env.STATIC_DIR = 'dist-e2e/guest'
const browser = await launch()
const problems = []
const open = async (url, viewport = { width: 1366, height: 860 }) => {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && !/status of (4|5)\d\d|ERR_INTERNET_DISCONNECTED/.test(m.text()) && problems.push(`console: ${m.text()}`))
  await page.goto(url)
  return page
}
const see = (page, text) => page.getByText(text, { exact: false }).first().waitFor()
const png = 'samples/first-attempt.png'

/* --------------------------------------------------------------- no AI key */
console.log('\nWithout an AI key')
const bare = await startApp({})

await test('about page: the visitor levels the side view by dragging', async () => {
  const p = await open(`${bare.url}/about`)
  await see(p, 'Understand Engineering. Improve Your Work.')
  const view = p.getByRole('slider', { name: 'Side view height on the page' })
  const b = await view.boundingBox()
  const scale = (await p.locator('figure svg').first().boundingBox()).width / 216
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await p.mouse.down()
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 14 * scale, { steps: 8 })
  await p.mouse.up()
  await see(p, 'You fixed it yourself')
  await p.context().close()
})

await test('full demo round: check, ask, get hints, correct by hand, check again', async () => {
  const p = await open(`${bare.url}/demo`)
  await p.getByRole('button', { name: 'Check this drawing' }).click()
  await see(p, 'Partially correct')
  await see(p, 'DEMO, simulated result')
  assert.equal(await p.getByRole('button', { name: 'Help me understand this' }).count(), 4)

  await p.getByRole('button', { name: 'Help me understand this' }).first().click()
  await see(p, 'how did you decide how high on the page')
  await see(p, 'DEMO, scripted')
  await p.getByRole('button', { name: 'I put it where there was space' }).click()
  await p.getByRole('button', { name: 'The bottom edge' }).click()
  await see(p, 'Can one edge be both?')
  await p.getByLabel('Your message').fill('just give me the answer')
  await p.keyboard.press('Enter')
  await see(p, 'I won’t give you the answer')
  await p.getByLabel('Your message').fill('it should touch the top edge there')
  await p.keyboard.press('Enter')
  await p.getByRole('button', { name: 'The height' }).click()
  await see(p, 'Now use your ruler idea')

  await p.getByRole('button', { name: 'Correct the drawing' }).click()
  assert.ok(await p.getByRole('button', { name: 'Check my corrections' }).isDisabled(), 'needs a change first')
  await p.getByRole('slider', { name: 'Side view height on the page' }).focus()
  for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowDown')
  await p.getByLabel('Hole size in the top view').fill('10')
  await p.getByRole('button', { name: 'Check my corrections' }).click()
  await see(p, 'Your last version had 4 possible issues. This one has 3 possible issues.')
  await see(p, 'Written hole size does not match the drawing')

  await p.getByRole('button', { name: 'Correct the drawing' }).click()
  await p.getByRole('slider', { name: 'Side view width' }).focus()
  for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowRight')
  await p.getByLabel('Dashed', { exact: true }).check()
  await p.getByLabel('Hole size in the top view').fill('20')
  await p.getByRole('button', { name: 'Check my corrections' }).click()
  await p.getByRole('heading', { name: 'Appears correct', exact: true }).waitFor()
  await see(p, 'This one has no issues.')
  await p.context().close()
})

await test('demo also covers "appears incorrect" and can be fully corrected', async () => {
  const p = await open(`${bare.url}/demo?sample=rushed`)
  await p.getByRole('heading', { name: 'Appears incorrect', exact: true }).waitFor()
  await p.getByRole('button', { name: 'Correct the drawing' }).click()
  await p.getByLabel('Move the top view sideways').fill('0')
  await p.getByLabel('Draw the hole’s hidden edges').check()
  await p.getByLabel('Add the step, depth').check()
  await p.getByLabel('Dashed', { exact: true }).check()
  await p.getByLabel('Hole size in the top view').fill('20')
  await p.getByRole('slider', { name: 'Side view height on the page' }).focus()
  for (let i = 0; i < 14; i++) await p.keyboard.press('ArrowUp')
  await p.getByRole('slider', { name: 'Side view width' }).focus()
  for (let i = 0; i < 16; i++) await p.keyboard.press('ArrowLeft')
  await p.getByRole('button', { name: 'Check my corrections' }).click()
  await p.getByRole('heading', { name: 'Appears correct', exact: true }).waitFor()
  await p.context().close()
})

await test('real tutor and checker say they are not connected, and point to the demo', async () => {
  const p = await open(bare.url)
  await see(p, 'What are you stuck on?')
  await see(p, 'The AI tutor is not connected')
  assert.ok(await p.getByLabel('Your message').isDisabled())
  await p.goto(`${bare.url}/check`)
  await see(p, 'The drawing checker is not connected')
  assert.ok(await p.getByRole('button', { name: 'Analyze drawing' }).isDisabled())
  await p.goto(`${bare.url}/no-such-page`)
  await see(p, 'There is no page here')
  await p.context().close()
})

await test('no page is wider than the screen on phone, tablet or desktop', async () => {
  for (const width of [360, 768, 1024, 1440]) {
    for (const path of ['/', '/about', '/dashboard', '/check', '/demo', '/demo?sample=rushed', '/account']) {
      const p = await open(bare.url + path, { width, height: 800 })
      await p.locator('h1').first().waitFor({ state: 'attached' })
      const extra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(extra <= 0, `${path} at ${width}px is ${extra}px too wide`)
      await p.context().close()
    }
  }
})

await test('light, dark and automatic: applied before drawing, remembered, and readable on every page', async () => {
  const p = await open(bare.url)
  const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor)
  assert.equal(await bg(), 'rgb(255, 255, 255)')
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(14, 23, 40)')
  await p.getByRole('radio', { name: 'Light' }).click()
  assert.equal(await bg(), 'rgb(255, 255, 255)', 'a choice wins over the device')
  await p.getByRole('radio', { name: 'Dark' }).click()
  await p.emulateMedia({ colorScheme: 'light' })
  await p.reload()
  assert.equal(await bg(), 'rgb(14, 23, 40)', 'the choice is remembered')
  // Measure the contrast of all visible text on its real background.
  for (const mode of ['Dark', 'Light']) {
    for (const path of ['/', '/about', '/dashboard', '/check', '/demo', '/demo?sample=first-attempt', '/account']) {
      await p.goto(bare.url + path)
      await p.getByRole('radio', { name: mode }).click()
      await p.locator('h1').first().waitFor({ state: 'attached' })
      await p.waitForTimeout(350)
      const weak = await p.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        const rgb = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
        const over = (a, b) => a.slice(0, 3).map((x, i) => x * a[3] + b[i] * (1 - a[3]))
        const lum = (v) => { const [r, g, b] = v.map((x) => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
        const out = []
        for (const el of document.querySelectorAll('body *')) {
          const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
          if (!text || el.closest('svg, .sr-only, :disabled, script') || !el.checkVisibility()) continue
          const layers = []
          for (let e = el; e; e = e.parentElement) layers.unshift(rgb(getComputedStyle(e).backgroundColor))
          let back = [255, 255, 255]
          for (const l of layers) back = over(l, back)
          const front = over(rgb(getComputedStyle(el).color), back)
          const [hi, lo] = [lum(front), lum(back)].sort((a, b) => b - a)
          const ratio = (hi + 0.05) / (lo + 0.05)
          if (ratio < 4.5) out.push(`${ratio.toFixed(1)} "${el.textContent.trim().slice(0, 40)}"`)
        }
        return out
      })
      assert.deepEqual(weak, [], `${path} in ${mode}`)
    }
  }
  await p.context().close()
})

await test('sidebar: folds, stays folded, and becomes a menu on phones', async () => {
  const p = await open(bare.url)
  await p.getByRole('button', { name: 'Close sidebar' }).click()
  await p.reload()
  await p.getByRole('button', { name: 'Open sidebar' }).waitFor()
  await p.getByRole('link', { name: 'Demo', exact: true }).click()
  await see(p, 'Pick a drawing to hand in')
  await p.setViewportSize({ width: 390, height: 800 })
  await p.getByRole('button', { name: 'Open menu' }).click()
  await p.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Your work' }).click()
  await see(p, 'Welcome')
  await p.waitForFunction(() => !document.querySelector('dialog[open]'))
  await p.context().close()
})

await test('installed app: has a valid manifest and icons, and demo mode opens offline', async () => {
  const p = await open(bare.url)
  const m = await (await fetch(`${bare.url}/manifest.webmanifest`)).json()
  for (const i of m.icons) assert.equal((await fetch(bare.url + i.src)).headers.get('content-type'), 'image/png')
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.waitForFunction(() => navigator.serviceWorker.controller)
  await p.goto(`${bare.url}/demo`)
  await see(p, 'Pick a drawing to hand in')
  await p.context().setOffline(true)
  await p.goto(`${bare.url}/demo`)
  await p.getByRole('button', { name: 'Check this drawing' }).click()
  await p.getByRole('heading', { name: 'Partially correct', exact: true }).waitFor()
  await p.context().close()
})
bare.stop()

/* ---------------------------------------------- opened inside Claude */
console.log('\nThe single-page version, with a stand-in for Claude')
buildSite('dist-e2e/static', { VITE_ROUTER: 'memory', VITE_BASE: './' })
const hosted = await startApp({ STATIC_DIR: 'dist-e2e/static' })

await test('without Claude it says so, and demo mode still works', async () => {
  const p = await open(hosted.url)
  await see(p, 'Open this page inside Claude while you are signed in')
  await p.getByRole('link', { name: 'Demo mode' }).click()
  await see(p, 'Pick a drawing to hand in')
  assert.equal(new URL(p.url()).hash, '#demo')
  await p.context().close()
})

await test('inside Claude: chat, check a PDF, discuss it, and see clear errors', async () => {
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 } })
  const p = await context.newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  await p.addInitScript(() => {
    window.calls = []
    window.answers = []
    const sample = async () => {}
    sample.limits = async () => ({ images: { maxCount: 8 } })
    sample.json = async (input, options) => {
      window.calls.push({ input, tier: options.modelTier, images: (options.images ?? []).map((b) => b.type), cache: options.cache })
      const a = window.answers.shift()
      if (a.code) throw a
      return a
    }
    const desktop = { install: { state: async () => 'available', request: async () => 'cancelled' } }
    window.claude = { use: async (n) => ({ sample, desktop })[n] ?? null }
  })
  const next = (...a) => p.evaluate((x) => window.answers.push(...x), a)
  const last = () => p.evaluate(() => window.calls.at(-1))
  await p.goto(hosted.url)
  await p.getByRole('button', { name: 'Install app' }).waitFor()
  await next(reply('Which part is confusing?'))
  await p.getByLabel('Your message').fill('I am stuck on side views')
  await p.keyboard.press('Enter')
  await see(p, 'Which part is confusing?')
  let c = await last()
  assert.ok(c.input[0].content.includes('patient university teaching assistant') && c.input.at(-1).content === 'I am stuck on side views')
  assert.equal(c.cache, false)
  await p.getByRole('navigation', { name: 'Recent chats' }).getByText('I am stuck on side views').waitFor()

  await p.getByRole('link', { name: 'Check a drawing' }).first().click()
  await p.getByLabel('Choose a drawing').setInputFiles('samples/first-attempt.pdf')
  await p.locator('img[alt="Your drawing"]').waitFor()
  await p.getByLabel('Orthographic Projection').check()
  await next(REVIEW)
  await p.getByRole('button', { name: 'Analyze drawing' }).click()
  await p.getByRole('heading', { name: 'Partially correct' }).waitFor()
  c = await last()
  assert.deepEqual([c.images, c.tier], [['image/png'], 'complex'], 'the PDF page is sent as an image')

  await next({ code: 'not_granted', message: 'x' })
  await p.getByRole('button', { name: 'Help me understand this' }).first().click()
  await see(p, 'needs your permission to use Claude')
  await next(reply('Where did you take the width from?'))
  await p.getByRole('button', { name: 'Send again' }).click()
  await see(p, 'Where did you take the width from?')
  assert.equal((await last()).images.length, 1, 'the drawing is shared with the tutor')
  await context.close()
})
hosted.stop()

/* ------------------------------------- real workflows, both AI providers */
for (const provider of ['openrouter', 'gemini', 'anthropic']) {
  console.log(`\nWith an AI service (${provider} format, canned answers)`)
  const ai = await fakeAi()
  const app = await startApp(
    provider === 'openrouter'
      ? { OPENROUTER_API_KEY: 'test-key-openrouter', OPENROUTER_BASE_URL: ai.url }
      : provider === 'gemini'
      ? { GEMINI_API_KEY: 'test-key-gemini', GEMINI_BASE_URL: ai.url }
      : { ANTHROPIC_API_KEY: 'test-key-anthropic', ANTHROPIC_BASE_URL: ai.url },
  )
  const sent = () => JSON.stringify(ai.calls.at(-1).body)
  const p = await open(`${app.url}/check`)

  await test('refuses a file that only pretends to be an image', async () => {
    await p.getByLabel('Choose a drawing').setInputFiles({ name: 'drawing.png', mimeType: 'image/png', buffer: Buffer.from('<html>hello</html>') })
    await see(p, 'Use a JPG, PNG or PDF file')
    await p.getByLabel('Choose a drawing').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(11 * 1024 * 1024, 1) })
    await see(p, 'The limit is 10 MB')
  })

  await test('upload, preview, analyze, and see validated results', async () => {
    await p.getByLabel('Choose a drawing').setInputFiles(png)
    await p.getByRole('img', { name: 'Your drawing' }).waitFor()
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await see(p, 'Choose what kind of drawing it is')
    await p.getByLabel('Orthographic Projection').check()
    ai.queue.push({ answer: REVIEW, delay: 300 })
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await see(p, 'The AI is checking your drawing')
    await p.getByRole('heading', { name: 'Partially correct' }).waitFor()
    await see(p, 'No assignment instructions were provided')
    await p.getByRole('button', { name: 'Show issue 1' }).waitFor()
    assert.ok(sent().includes('careful reviewer'), 'reviewer role is used')
    assert.ok(/"(mimeType|media_type)":"image\/png"|data:image\/png/.test(sent()), 'image is sent')
  })

  await test('"Help me understand this" opens the tutor with the drawing and the issue', async () => {
    ai.queue.push({ answer: reply('How did you choose the width of the side view?') })
    await p.getByRole('button', { name: 'Help me understand this' }).first().click()
    await see(p, 'How did you choose the width of the side view?')
    assert.ok(sent().includes('patient university teaching assistant'), 'tutor role is used')
    assert.ok(sent().includes('Start there') && sent().includes('Depth may not agree'), 'issue is passed on')
    assert.ok(/"(mimeType|media_type)":"image\/png"|data:image\/png/.test(sent()), 'drawing is passed on')
    assert.equal(ai.calls.length, 2, 'the conversation starts exactly once')
  })

  await test('the conversation continues, keeps context, and survives a reload', async () => {
    ai.queue.push({ answer: reply('Good. **Why** that view?', { stage: 'evaluate', known: ['Depth is in the top view'] }) })
    await p.getByRole('button', { name: 'From the top view' }).click()
    await see(p, 'that view?')
    assert.ok(sent().includes('How did you choose the width'), 'earlier messages are sent')
    await p.reload()
    await see(p, 'that view?')
    await see(p, 'Depth is in the top view')
    ai.queue.push({ answer: reply('I can see your sketch. What is this line?') })
    await p.getByLabel('Attach an image').first().setInputFiles(png)
    await p.getByRole('button', { name: 'Remove image' }).waitFor()
    await p.getByLabel('Your message').fill('here is my sketch')
    await p.keyboard.press('Enter')
    await see(p, 'I can see your sketch')
    assert.equal(sent().match(/"(mimeType|media_type)":"image\/(png|jpeg)"|data:image\/(png|jpeg)/g).length, 2, 'drawing and new image are sent')
    assert.ok(sent().includes('Depth is in the top view'), 'the tutor’s notes are sent back')
  })

  await test('a failed answer shows an error, and "Send again" works', async () => {
    ai.queue.push({ answer: 'garbage' }, { answer: '{"message": 5}' })
    await p.getByLabel('Your message').fill('because it shows front to back')
    await p.keyboard.press('Enter')
    await see(p, 'did not pass our checks')
    ai.queue.push({ answer: reply('Exactly right reasoning.') })
    await p.getByRole('button', { name: 'Send again' }).click()
    await see(p, 'Exactly right reasoning.')
    assert.equal(await p.getByText('because it shows front to back').count(), 1, 'the message is not repeated')
  })

  await test('upload the corrected drawing (PDF) and compare with the last check', async () => {
    await p.getByRole('link', { name: 'Upload corrected drawing' }).click()
    await see(p, 'Check your corrected drawing')
    assert.ok(await p.getByLabel('Orthographic Projection').isChecked(), 'category is remembered')
    await p.getByLabel('Choose a drawing').setInputFiles('samples/first-attempt.pdf')
    await p.locator('img[alt="Your drawing"]').waitFor()
    await p.getByLabel('Assignment instructions').fill('First-angle projection, scale 1:1')
    ai.queue.push({ answer: BETTER })
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await see(p, 'Your last version had 2 possible issues. This one has 1 possible issue.')
    assert.ok(sent().includes('Depth may not agree') && sent().includes('First-angle projection'), 'earlier issues and instructions are sent')
    assert.ok(sent().includes(provider === 'openrouter' ? 'data:image/jpeg' : 'application/pdf'), 'the PDF is sent, as an image where needed')
    assert.equal(await p.getByText('No assignment instructions were provided').count(), 0)
    await p.locator('img[alt="first-attempt.pdf"]').waitFor()
  })

  await test('"Discuss These Results" starts a conversation about all results', async () => {
    ai.queue.push({ answer: reply('Which part first?') })
    await p.getByRole('button', { name: 'Discuss These Results With AI Tutor' }).click()
    await see(p, 'Which part first?')
    assert.ok(sent().includes('wants to talk about the results'))
  })

  await test('pages with real history also fit a phone, and the message box stays at the bottom', async () => {
    const chatUrl = p.url()
    const box = await p.getByLabel('Your message').boundingBox()
    assert.ok(box.y > 700, `message box is at ${box.y}px of 860px`)
    for (const width of [360, 1366]) {
      await p.setViewportSize({ width, height: 860 })
      for (const url of [chatUrl, `${app.url}/dashboard`]) {
        await p.goto(url)
        await p.getByText('Which part first?').or(p.getByText('Welcome back')).first().waitFor()
        const extra = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('main *')].filter((e) => !e.closest('.sr-only')).map((e) => Math.round(e.getBoundingClientRect().right - innerWidth))))
        assert.equal(extra, 0, `${url} at ${width}px`)
      }
    }
  })

  await test('dashboard lists the work and can delete it', async () => {
    await p.goto(`${app.url}/dashboard`)
    await see(p, 'Welcome back')
    assert.equal(await p.getByRole('button', { name: /^Delete check/ }).count(), 2)
    await p.getByRole('button', { name: /^Delete check/ }).first().click()
    await p.getByRole('button', { name: 'Delete', exact: true }).click()
    await p.waitForFunction(() => document.querySelectorAll('[aria-label^="Delete check"]').length === 1)
  })

  await test('service errors become clear messages, and cancel works', async () => {
    await p.goto(`${app.url}/check`)
    await p.getByLabel('Choose a drawing').setInputFiles(png)
    await p.getByLabel('Technical Drawing').check()
    ai.queue.push({ status: 401 })
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await see(p, 'rejected the server’s key')
    ai.queue.push({ answer: REVIEW, delay: 4000 })
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await p.getByRole('button', { name: 'Cancel' }).click()
    await p.getByRole('button', { name: 'Analyze drawing' }).waitFor()
    ai.queue.length = 0
    ai.queue.push({ answer: { ...REVIEW, status: 'cannot_review', overall_evaluation: null, summary: 'This is a photo of a cat, not a drawing.' } })
    await p.getByRole('button', { name: 'Analyze drawing' }).click()
    await p.getByRole('heading', { name: 'Could not be checked' }).waitFor()
  })

  await test('the key never reaches the browser or the server log', async () => {
    const key = `test-key-${provider}`
    const files = await p.evaluate(async () => Promise.all(performance.getEntriesByType('resource').map((r) => fetch(r.name).then((x) => x.text(), () => ''))))
    assert.ok(!files.join('').includes(key))
    assert.ok(!(await p.content()).includes(key) && !app.log().includes(key))
  })
  await p.context().close()
  app.stop()
  ai.stop()
}

/* --------------------------------------------------------------- accounts */
console.log('\nWith accounts (stand-in for Supabase)')
const sbUrl = 'http://localhost:8990'
const accountEnv = { VITE_SUPABASE_URL: sbUrl, VITE_SUPABASE_ANON_KEY: 'anon-test' }
buildSite('dist-e2e/accounts', accountEnv)
const sb = await fakeSupabase(8990)
const ai = await fakeAi()
const app = await startApp({ GEMINI_API_KEY: 'k', GEMINI_BASE_URL: ai.url, REQUIRE_SIGN_IN: 'true', STATIC_DIR: 'dist-e2e/accounts', ...accountEnv })
const signIn = async (p, email, password) => {
  await p.goto(`${app.url}/account`)
  await p.getByLabel('Email').fill(email)
  await p.getByLabel('Password').fill(password)
  await p.getByRole('button', { name: 'Sign in', exact: true }).click()
}

await test('sign-in is required, history is saved per student, and signing out clears drawings', async () => {
  const p = await open(app.url)
  await see(p, 'Sign in to use the tutor')
  await signIn(p, 'sara@example.com', 'wrong-password')
  await see(p, 'don’t match an account')
  await signIn(p, 'sara@example.com', 'test-pass-1')
  await see(p, 'saved to your account')
  await p.goto(`${app.url}/check`)
  await p.getByLabel('Choose a drawing').setInputFiles(png)
  await p.getByLabel('Other').check()
  ai.queue.push({ answer: REVIEW })
  await p.getByRole('button', { name: 'Analyze drawing' }).click()
  await p.getByRole('heading', { name: 'Partially correct' }).waitFor()
  const resultUrl = p.url()
  assert.equal(sb.rows.reviews.length, 1)
  assert.ok(!JSON.stringify(sb.rows).includes('iVBOR'), 'the drawing itself is not in the database')
  await p.goto(`${app.url}/account`)
  await p.getByRole('button', { name: 'Sign out' }).click()
  await p.waitForURL(`${app.url}/`)
  await see(p, 'Sign in to use the tutor')
  const left = await p.evaluate(() => new Promise((done) => {
    const r = indexedDB.open('ai-engineering-assistant')
    r.onsuccess = () => (r.result.transaction('files').objectStore('files').count().onsuccess = (e) => done(e.target.result))
  }))
  assert.equal(left, 0, 'no drawings stay on the device')
  await signIn(p, 'omar@example.com', 'test-pass-2')
  await see(p, 'Drawings you check will be listed here')
  await p.goto(resultUrl)
  await see(p, 'These results are not here')
  assert.equal(await p.getByRole('navigation', { name: 'Recent chats' }).getByRole('link').count(), 0)
  await p.context().close()
})
app.stop()
ai.stop()
sb.stop()
rmSync('dist-e2e', { recursive: true, force: true })

await test('no script errors or blocked content on any page', async () => assert.deepEqual([...new Set(problems)], []))
await browser.close()
console.log(`\n${passed} passed, ${failures.length} failed`)
process.exit(failures.length ? 1 : 0)
