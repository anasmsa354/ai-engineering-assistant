/** An error whose message is safe, and useful, to show to a student. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const errors = {
  notConfigured: () =>
    new AppError('AI_NOT_CONFIGURED', 503, 'The AI is not connected on this server yet. You can still use demo mode.'),
  aiKey: () =>
    new AppError('AI_KEY_REJECTED', 502, 'The AI service rejected the server’s key or model name. The site owner needs to check the AI settings.'),
  aiBusy: () => new AppError('AI_BUSY', 429, 'The AI service is at its limit right now. Wait a minute, then try again.'),
  aiTimeout: () => new AppError('AI_TIMEOUT', 504, 'The AI took too long to answer. Try again. A smaller or clearer file can help.'),
  aiDown: () => new AppError('AI_UNAVAILABLE', 502, 'The AI service could not be reached. Try again in a moment.'),
  aiBadOutput: () =>
    new AppError('AI_BAD_OUTPUT', 502, 'The AI’s answer did not pass our checks, so it is not shown. Try again.'),
  aiDeclined: () => new AppError('AI_DECLINED', 422, 'The AI declined this request. Try describing the engineering topic you need help with.'),
  dailyLimit: () => new AppError('DAILY_LIMIT', 429, 'This site has used all its AI requests for today. Demo mode still works.'),
  tooFast: () => new AppError('TOO_MANY_REQUESTS', 429, 'That was a lot of requests in a short time. Wait a minute, then try again.'),
  badFile: (message: string) => new AppError('BAD_FILE', 400, message),
  badRequest: (message: string) => new AppError('BAD_REQUEST', 400, message),
  tooLarge: () => new AppError('TOO_LARGE', 413, 'That file is too large to send. Use a file under 10 MB.'),
  origin: () => new AppError('ORIGIN_NOT_ALLOWED', 403, 'This request came from a website that is not allowed to use this server.'),
  signIn: () => new AppError('SIGN_IN_REQUIRED', 401, 'Sign in to use the AI tutor and the drawing checker.'),
}
