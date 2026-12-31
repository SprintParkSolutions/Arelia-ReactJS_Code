import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'

function ApprovalPdfPage({ document, number }: { document: PDFDocumentProxy; number: number }) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = frame.current
    const surface = canvas.current
    if (!element || !surface) return
    let disposed = false
    let rendering: RenderTask | undefined

    async function draw(target: HTMLCanvasElement, wrapper: HTMLDivElement) {
      try {
        const page = await document.getPage(number)
        if (disposed) return
        const natural = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: 760 / natural.width })
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 4096 / Math.max(viewport.height, viewport.width))
        target.width = Math.ceil(viewport.width * ratio)
        target.height = Math.ceil(viewport.height * ratio)
        wrapper.style.aspectRatio = viewport.width + ' / ' + viewport.height
        rendering = page.render({ canvas: target, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
        await rendering.promise
      } catch {
        if (!disposed) setFailed(true)
      }
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        void draw(surface, element)
      }
    }, { rootMargin: '240px' })
    observer.observe(element)

    return () => {
      disposed = true
      observer.disconnect()
      rendering?.cancel()
    }
  }, [document, number])

  return <div className="designLayout__pdfPage" ref={frame}>
    {failed && <p role="alert">Page {number} could not be previewed. Open the PDF in a new tab to read it.</p>}
    <canvas ref={canvas} width={1} height={1} role="img" aria-label={'PDF page ' + number} hidden={failed} />
  </div>
}

export function ScrollableApprovalPdf({ source, title }: { source: string; title: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let disposed = false
    let task: PDFDocumentLoadingTask | undefined

    async function load() {
      try {
        const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
        if (disposed) return
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        task = pdfjs.getDocument({ url: source })
        const document = await task.promise
        if (!disposed) setPdf(document)
      } catch {
        if (!disposed) setFailed(true)
      }
    }

    void load()
    return () => {
      disposed = true
      void task?.destroy().catch(() => undefined)
    }
  }, [source])

  if (failed) return <p role="alert">Unable to preview this PDF. Open it in a new tab or download it.</p>
  if (!pdf) return <p role="status">Rendering PDF preview...</p>
  return <div className="designLayout__pdfScroll" tabIndex={0} role="region" aria-label={title + ' PDF preview'} data-lenis-prevent>
    {Array.from({ length: pdf.numPages }, (_, i) => <ApprovalPdfPage key={i} document={pdf} number={i + 1} />)}
  </div>
}
