import { useLayoutEffect, useRef } from 'react'
import { FiArrowLeft, FiArrowRight, FiCheck, FiCompass } from 'react-icons/fi'
import { guideDescription, steps } from './useNavigationGuide'
import './NavigationGuide.css'

export function NavigationGuide({ index, move, currentStep }: { index: number; move: (index: number) => void; currentStep?: number }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [id, title] = steps[index]
  const description = guideDescription(index, currentStep)

  useLayoutEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])

  useLayoutEffect(() => {
    const box = card.current!
    const spot = ring.current!
    let previous: HTMLElement | null = null
    let frame: number
    // Follow drawer animations and layout shifts while project data arrives.
    function position() {
      const selector = id === 'journey' ? '.projectJourney [aria-current="step"]'
        : id === 'tracking' || id === 'approvals' ? 'button[title="' + title + '"]'
        : '[data-guide="' + id + '"], .approvalNavigation__child[title="' + title + '"]'
      const target = Array.from(document.querySelectorAll<HTMLElement>(selector))
        .find(node => node.offsetWidth) ?? null
      if (target && previous !== target) {
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      }
      previous = target
      const r = target?.getBoundingClientRect()
      const w = innerWidth, h = innerHeight
      const cw = box.offsetWidth, ch = box.offsetHeight
      let x = (w - cw) / 2, y = (h - ch) / 2
      if (r) {
        x = r.left + r.width / 2 - cw / 2
        if (r.right + cw + 32 < w && id !== 'journey') {
          x = r.right + 20
          y = r.top + (r.height - ch) / 2
        } else {
          y = h - r.bottom >= ch + 32 || h - r.bottom > r.top ? r.bottom + 18 : r.top - ch - 18
        }
      }
      spot.style.cssText = r ? `left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px` : 'width:0;height:0'
      box.style.left = Math.max(12, Math.min(x, w - cw - 12)) + 'px'
      box.style.top = Math.max(12, Math.min(y, h - ch - 12)) + 'px'
      frame = requestAnimationFrame(position)
    }
    position()
    return () => cancelAnimationFrame(frame)
  }, [id, title])

  return <dialog ref={dialog} className="navigationGuide" aria-label="Navigation Guide"
    onCancel={event => { event.preventDefault(); move(-1) }}>
    <div ref={ring} className="guideSpot" />
    <div ref={card} className="guideCard">
      <div aria-live="polite" aria-atomic="true">
        <div className="guideMeta">
          <FiCompass aria-hidden="true" />
          Navigation Guide
          <span>{index + 1} of {steps.length}</span>
        </div>
        <div className="guideProgress" aria-hidden="true">
          {steps.map(([key], i) => <span key={key} className={i <= index ? 'filled' : ''} />)}
        </div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <footer>
        <button type="button" onClick={() => move(-1)}>Skip tour</button>
        {index > 0 && <button type="button" onClick={() => move(index - 1)}>
          <FiArrowLeft aria-hidden="true" /> Back
        </button>}
        <button type="button" autoFocus onClick={() => move(index + 1)}>
          {index === steps.length - 1
            ? <>Finish <FiCheck aria-hidden="true" /></>
            : <>Next <FiArrowRight aria-hidden="true" /></>}
        </button>
      </footer>
    </div>
  </dialog>
}
