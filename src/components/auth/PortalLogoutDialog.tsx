import { useEffect, useRef } from 'react'
import { FiLogOut } from 'react-icons/fi'
import './PortalBackConfirmation.css'

export function PortalLogoutDialog({ onCancel, onConfirm }: {
  onCancel: () => void
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return

    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="portalBackConfirmation"
      aria-labelledby="portal-back-confirmation-title"
      aria-describedby="portal-back-confirmation-description"
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      <div className="portalBackConfirmation__body">
        <span className="portalBackConfirmation__icon" aria-hidden="true">
          <FiLogOut />
        </span>
        <div>
          <h2 id="portal-back-confirmation-title">Do you want to log out?</h2>
          <p id="portal-back-confirmation-description">You will return to the login page.</p>
        </div>
      </div>
      <div className="portalBackConfirmation__actions">
        <button type="button" onClick={onCancel} autoFocus>No</button>
        <button type="button" className="portalBackConfirmation__confirm" onClick={onConfirm}>Yes</button>
      </div>
    </dialog>
  )
}
