import { FILE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_EDGE, MAX_PDF_PAGES, MAX_UPLOAD_BYTES, type FileType } from '@shared/limits'
import type { FilePayload } from '@shared/schemas'

export class FileProblem extends Error {}

export type PreparedFile = { blob: Blob; name: string; mediaType: FileType }

async function realType(file: Blob): Promise<FileType | null> {
  const b = new Uint8Array(await file.slice(0, 1024).arrayBuffer())
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (new TextDecoder('latin1').decode(b).includes('%PDF-')) return 'application/pdf'
  return null
}

/** Checks a chosen file, and shrinks big photos so they upload quickly. */
export async function prepareFile(file: File, { allowPdf = true } = {}): Promise<PreparedFile> {
  if (file.size === 0) throw new FileProblem('That file is empty. Choose another one.')
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new FileProblem(`That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${MAX_UPLOAD_BYTES / 1048576} MB.`)
  }
  const type = await realType(file)
  if (!type || !FILE_TYPES.includes(type)) {
    throw new FileProblem('Use a JPG, PNG or PDF file. From a CAD program, export the drawing as PDF first.')
  }
  if (type === 'application/pdf') {
    if (!allowPdf) throw new FileProblem('Attach a JPG or PNG image here. To check a PDF, use the drawing checker.')
    const { pdfPageCount } = await import('./pdf')
    const pages = await pdfPageCount(file)
    if (pages > MAX_PDF_PAGES) throw new FileProblem(`That PDF has ${pages} pages. Upload up to ${MAX_PDF_PAGES} pages at a time.`)
    return { blob: file, name: file.name, mediaType: type }
  }
  return shrinkImage(file, type)
}

async function shrinkImage(file: File, type: 'image/jpeg' | 'image/png'): Promise<PreparedFile> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new FileProblem('That image could not be opened. It may be damaged. Try saving it again.')
  }
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height))
  // Redrawing also removes hidden photo data such as where the picture was taken.
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const encode = (t: string, q?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, t, q))
  let blob = await encode(type, 0.92)
  let mediaType: FileType = type
  if (!blob || blob.size > MAX_IMAGE_BYTES) {
    blob = await encode('image/jpeg', 0.85)
    mediaType = 'image/jpeg'
  }
  if (!blob || blob.size > MAX_IMAGE_BYTES) throw new FileProblem('That image is too detailed to send. Save a smaller copy and try again.')
  return { blob, name: file.name, mediaType }
}

export async function toPayload(blob: Blob, mediaType: FileType): Promise<FilePayload> {
  const url = await new Promise<string>((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result as string)
    reader.onerror = () => fail(new FileProblem('That file could not be read. Choose it again.'))
    reader.readAsDataURL(blob)
  })
  return { mediaType, data: url.slice(url.indexOf(',') + 1) }
}
