import { useEffect, useState, type ReactNode } from 'react'
import type { FileType } from '@shared/limits'
import { FileProblem } from '@/lib/files'

/** Turns an image or a PDF into one element per page. */
export function useFilePages(file: { blob: Blob; mediaType: string; url: string } | null | undefined, alt: string): { pages: ReactNode[]; problem: string } {
  const [pdf, setPdf] = useState<string[] | null>(null)
  const [problem, setProblem] = useState('')
  const isPdf = (file?.mediaType as FileType) === 'application/pdf'

  useEffect(() => {
    setPdf(null)
    setProblem('')
    if (!file || !isPdf) return
    let live = true
    import('@/lib/pdf')
      .then((m) => m.pdfToImages(file.blob))
      .then(
        (p) => live && setPdf(p),
        (e) => live && setProblem(e instanceof FileProblem ? e.message : 'The preview could not be made.'),
      )
    return () => {
      live = false
    }
  }, [file, isPdf])

  if (!file) return { pages: [], problem }
  const urls = isPdf ? pdf : [file.url]
  if (!urls) return { pages: problem ? [] : [<div key="wait" className="grid aspect-[1.4] place-items-center text-slate">Opening the drawing</div>], problem }
  return { pages: urls.map((u, i) => <img key={i} src={u} alt={urls.length > 1 ? `${alt}, page ${i + 1}` : alt} className="block h-auto w-full" />), problem }
}
