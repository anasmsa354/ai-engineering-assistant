import { MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from '../../shared/limits'
import type { FilePayload } from '../../shared/schemas'
import { errors } from '../../shared/errors'

const startsWith = (b: Buffer, sig: number[]) => sig.every((v, i) => b[i] === v)

/** Reads the first bytes. The name and the declared type cannot be trusted. */
export function sniffType(b: Buffer): FilePayload['mediaType'] | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (b.subarray(0, 1024).includes('%PDF-')) return 'application/pdf'
  return null
}

export function checkFile(file: FilePayload, { allowPdf = true } = {}): FilePayload {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(file.data)) throw errors.badFile('The file was damaged on the way here. Choose it again.')
  const bytes = Buffer.from(file.data, 'base64')
  const actual = sniffType(bytes)
  if (!actual) throw errors.badFile('That is not a JPG, PNG or PDF file, even if its name says so.')
  if (actual !== file.mediaType) throw errors.badFile('The file’s contents do not match its type. Save it again as JPG, PNG or PDF.')
  if (actual === 'application/pdf') {
    if (!allowPdf) throw errors.badFile('Attach a JPG or PNG image here. To check a PDF, use the drawing checker.')
    if (bytes.length > MAX_UPLOAD_BYTES) throw errors.tooLarge()
    if (bytes.includes('/Encrypt')) throw errors.badFile('This PDF is locked with a password. Save an unlocked copy and try again.')
  } else if (bytes.length > MAX_IMAGE_BYTES) {
    throw errors.tooLarge()
  }
  return file
}
