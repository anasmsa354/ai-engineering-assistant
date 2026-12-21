import { Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { NO_SERVER } from '@/lib/env'
import { Notice } from './ui'

/** One honest message for every place that needs the AI when it is not there. */
export function AiOff({ what }: { what: string }) {
  return (
    <Notice title={`${what} is not connected`}>
      {NO_SERVER
        ? 'This public page has no AI key. Open this page inside Claude while you are signed in, or run the project with a key, to get real answers.'
        : 'The AI server did not answer, or it has no key yet. Wait a moment and reload the page.'}{' '}
      <Link to="/demo" className="font-medium text-link underline">
        Demo mode
      </Link>{' '}
      works without it.
      <Link to="/demo" className="btn btn-primary mt-3 flex w-fit">
        <Sparkles className="size-5" aria-hidden /> Try the demo
      </Link>
    </Notice>
  )
}
