import { FiArrowRight } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import './ResumePortal.css'

export function ResumePortal() {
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
      </div>
    </main>
  )
}
