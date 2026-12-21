import type { FilePayload } from '../schemas'

export type Part = { text: string } | { file: FilePayload }
export type Turn = { role: 'user' | 'assistant'; parts: Part[] }
export type JsonSchema = Record<string, unknown>

export type GenerateOptions = {
  system: string
  turns: Turn[]
  schema: JsonSchema
  maxTokens: number
  signal: AbortSignal
}

/** The tutor and the reviewer only know this. Adding an AI service means adding one file. */
export interface AiProvider {
  /** Returns the model's JSON answer as a string. Throws AppError on failure. */
  generateJson(options: GenerateOptions): Promise<string>
}
