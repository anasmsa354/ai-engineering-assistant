import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useFilePages } from '@/components/FilePages'
import { AppPage } from '@/components/Shell'
import { Notice, Thinking } from '@/components/ui'
import { useApp, useStoredFile } from '@/lib/app'
import type { ReviewRecord } from '@/lib/types'
import { ReviewReport } from './ReviewReport'

/** Compares counts only. The AI’s own summary says which earlier issues look resolved. */
export function Comparison({ before, now }: { before: number; now: number }) {
  const n = (x: number) => (x === 0 ? 'no issues' : x === 1 ? '1 possible issue' : `${x} possible issues`)
  return (
    <p className="mt-4 rounded-control bg-surface px-4 py-3">
      Your last version had {n(before)}. This one has {n(now)}.
    </p>
  )
}

export default function ResultsPage() {
  const { id } = useParams()
  const { history, ready } = useApp()
  const navigate = useNavigate()
  const [record, setRecord] = useState<ReviewRecord | null | undefined>(undefined)
  const [before, setBefore] = useState<ReviewRecord | null>(null)

  useEffect(() => {
    if (!ready || !id) return
    setRecord(undefined)
    setBefore(null)
    history.get('reviews', id).then(
      (r) => {
        setRecord(r)
        if (r?.previousId) history.get('reviews', r.previousId).then(setBefore, () => {})
      },
      () => setRecord(null),
    )
  }, [id, history, ready])

  const stored = useStoredFile(record?.file.id)
  const { pages, problem } = useFilePages(stored, record?.fileName ?? 'Your drawing')

  if (!record) {
    return (
      <AppPage title="Results">
        <div className="wrap py-14">
          {record === undefined ? (
            <Thinking label="Opening your results" />
          ) : (
            <Notice title="These results are not here">
              They may have been deleted, or saved in a different browser.{' '}
              <Link to="/check" className="font-medium text-link underline">
                Check a drawing
              </Link>
            </Notice>
          )}
        </div>
      </AppPage>
    )
  }

  const missing = stored === null || problem
  return (
    <AppPage title="Results">
      <div className="wrap py-8 lg:py-10">
        <h1 className="mb-1 text-3xl [overflow-wrap:anywhere]">Results for {record.fileName}</h1>
        <p className="mb-6 text-slate">
          {record.category}, checked {record.instructions ? 'against the instructions you gave' : 'without assignment instructions'}
        </p>
        <ReviewReport
          review={record.review}
          pages={missing ? [<p key="gone" className="p-8 text-slate">{problem || 'The drawing is only kept on the device where you uploaded it.'}</p>] : pages}
          comparison={before && <Comparison before={before.review.issues.length} now={record.review.issues.length} />}
          onDiscuss={() => navigate(`/?review=${record.id}`)}
          onExplain={(i) => navigate(`/?review=${record.id}&issue=${i}`)}
          actions={
            <Link to={`/check?again=${record.id}`} className="btn btn-second">
              Upload corrected drawing
            </Link>
          }
        />
      </div>
    </AppPage>
  )
}
