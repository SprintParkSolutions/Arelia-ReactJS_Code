import { useState } from 'react'
import { FiArrowRight, FiLogOut } from 'react-icons/fi'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { PortalLogoutDialog } from './PortalLogoutDialog'
import './ResumePortal.css'

export function ResumePortal() {
  const [isLogoutOpen, setIsLogoutOpen] = useState(false)
  const { logout } = useAuth()
  const navigate = useNavigate()

  const confirmLogout = () => {
    setIsLogoutOpen(false)
    logout()
    void navigate('/login', { replace: true })
  }

  return (
    <main className="resumePortal">
      <div className="resumePortal__card">
        <img
          className="resumePortal__logo"
          src="/images/Logos/Arelia_Logo.webp"
          alt="Arelia"
          width={144}
          height={144}
        />
        <p>You are already signed in.</p>
        <Link className="resumePortal__continue" to="/dashboard">
          Continue to Client Portal
          <FiArrowRight aria-hidden="true" />
        </Link>
        <button className="resumePortal__logout" type="button" onClick={() => setIsLogoutOpen(true)}>
          Log Out
          <FiLogOut aria-hidden="true" />
        </button>
      </div>
      {isLogoutOpen && <PortalLogoutDialog onCancel={() => setIsLogoutOpen(false)} onConfirm={confirmLogout} />}
    </main>
  )
}
