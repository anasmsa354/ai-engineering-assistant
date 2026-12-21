import type { DrawingCategory, FileType } from '@shared/limits'
import type { LearnerState, Review } from '@shared/schemas'

/** A file kept on this device. The bytes live in the browser's own storage, never in a database we run. */
export type StoredFile = { id: string; name: string; mediaType: FileType; blob: Blob; owner: string }
export type Attachment = { id: string; name: string; mediaType: FileType }

export type ChatMessage = {
  id: string
  role: 'student' | 'tutor'
  text: string
  attachments: Attachment[]
  suggestions?: string[]
  demo?: boolean
}

export type Conversation = {
  id: string
  title: string
  messages: ChatMessage[]
  learner: LearnerState | null
  /** Set when the conversation started from drawing results. */
  context: { reviewId: string; focusIssue: number | null } | null
  updatedAt: string
}

export type ReviewRecord = {
  id: string
  fileName: string
  category: DrawingCategory
  instructions: string
  file: Attachment
  review: Review
  previousId: string | null
  updatedAt: string
}
