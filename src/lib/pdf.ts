import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { FileProblem } from './files'

GlobalWorkerOptions.workerSrc = workerUrl

async function open(blob: Blob) {
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
  try {
    return { task, doc: await task.promise }
  } catch (e) {
    void task.destroy()
    throw new FileProblem(
      (e as Error).name === 'PasswordException'
        ? 'This PDF is locked with a password. Save an unlocked copy and try again.'
        : 'That PDF could not be opened. It may be damaged. Try exporting it again.',
    )
  }
}

export async function pdfPageCount(blob: Blob) {
  const { task, doc } = await open(blob)
  const n = doc.numPages
  await task.destroy()
  return n
}

/** Pages as images, so a PDF drawing can be shown next to its feedback in every browser. */
export async function pdfToImages(blob: Blob, width = 1600): Promise<string[]> {
  const { task, doc } = await open(blob)
  const out: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, viewport }).promise
    out.push(canvas.toDataURL('image/png'))
  }
  await task.destroy()
  return out
}
