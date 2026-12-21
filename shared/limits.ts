/** Limits used by both the browser and the server, so they can never disagree. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // what a student may pick
export const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024 // what is sent to the AI after resizing
export const MAX_IMAGE_EDGE = 2400
export const MAX_PDF_PAGES = 5
export const MAX_INSTRUCTIONS = 6000
export const MAX_MESSAGE = 4000
export const MAX_MESSAGES = 40
export const MAX_IMAGES_PER_CHAT_REQUEST = 3

export const DRAWING_CATEGORIES = [
  'Orthographic Projection',
  'Isometric Drawing',
  'Engineering Graphics',
  'Technical Drawing',
  'Other',
] as const
export type DrawingCategory = (typeof DRAWING_CATEGORIES)[number]

export const FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const
export type FileType = (typeof FILE_TYPES)[number]
