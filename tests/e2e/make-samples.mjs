// Saves the three demo drawings as files, so the real checker can be tried with known mistakes.
import { writeFileSync } from 'node:fs'
import { launch, startApp } from './helpers.mjs'

const app = await startApp({})
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1500, height: 1200 } })
await page.goto(app.url + '/demo')
for (const [i, name] of ['first attempt', 'rushed version', 'finished version'].entries()) {
  const svg = await page.locator('label svg').nth(i).evaluate((el) => {
    el.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    return el.outerHTML
  })
  const file = `samples/${name.replace(' ', '-')}`
  await page.setContent(`<style>@page{size:297mm 210mm;margin:0}body{margin:0}svg{display:block;width:297mm;height:210mm}</style>${svg}`)
  if (i === 0) await page.pdf({ path: `${file}.pdf`, width: '297mm', height: '210mm', printBackground: true, pageRanges: '1' })
  await page.addStyleTag({ content: 'svg{width:1500px!important;height:1061px!important}' })
  writeFileSync(`${file}.png`, await page.locator('svg').screenshot())
  await page.goto(app.url + '/demo')
}
await browser.close()
app.stop()
