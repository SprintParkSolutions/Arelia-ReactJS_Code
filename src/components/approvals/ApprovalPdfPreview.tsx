import { useEffect, useState, useSyncExternalStore } from 'react'
import { FiExternalLink } from 'react-icons/fi'

import { ScrollableApprovalPdf } from './ScrollableApprovalPdf'

const touchPreviewQuery = '(max-width: 767px), (pointer: coarse)'

function subscribeToTouchPreview(callback: () => void) {
  const media = window.matchMedia?.(touchPreviewQuery)
  media?.addEventListener('change', callback)
  return () => media?.removeEventListener('change', callback)
}

function getTouchPreviewSnapshot() {
  return window.matchMedia?.(touchPreviewQuery).matches ?? false
}

export function ApprovalPdfPreview({ url, title }: { url: string; title: string }) {
  const isTouchPreview = useSyncExternalStore(subscribeToTouchPreview, getTouchPreviewSnapshot, () => false)
  const [source, setSource] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let previewUrl = ''

    async function load() {
      try {
        const response = await fetch(url, {
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        })
        if (!response.ok) throw new Error('PDF request failed')
        const blob = await response.blob()
        if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Invalid PDF response')
        if (controller.signal.aborted) return
        previewUrl = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'))
        setSource(previewUrl)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }

    void load()
    return () => {
      controller.abort()
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [url])

  return <div className="designLayout__pdfPreview">
    {error ? <p role="alert" className="designReview__error">Unable to preview this PDF. You can still download it.</p>
      : !source ? <p role="status">Loading PDF preview...</p>
      : <>
        {isTouchPreview || navigator.pdfViewerEnabled === false
          ? <ScrollableApprovalPdf key={source} source={source} title={title} />
          : <iframe src={source} title={title + ' PDF preview'} />}
        <a href={source} target="_blank" rel="noopener noreferrer">Open PDF in a new tab <FiExternalLink aria-hidden="true" /></a>
      </>}
  </div>
}
