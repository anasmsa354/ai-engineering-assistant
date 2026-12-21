import { Link } from 'react-router'
import { STATIC } from '@/lib/env'
import { Notice } from './ui'

/** One honest message for every place that needs the AI when it is not there. */
export function AiOff({ what }: { what: string }) {
  return (
    <Notice title={`${what} is not connected`}>
      {STATIC ? 'Open this page inside Claude while you are signed in, and it can answer with your Claude account.' : 'It needs an AI key on the server. The README explains how to add one.'}{' '}
      <Link to="/demo" className="font-medium text-link underline">
        Demo mode
      </Link>{' '}
      works without it.
    </Notice>
  )
}
